import { setTimeout as sleep } from "timers/promises";
import { chromium, type Browser, type Page, type Response } from "playwright";
import { scraperConfig } from "../../config/scraper";
import { NOISE_SELECTORS, ROTATING_SELECTORS } from "../../shared/constants/pageNoise";
import { logger } from "../../shared/utils/logger";
import { getRandomUserAgent } from "../../shared/utils/userAgentRotator";
import { proxyRotator, type Proxy } from "../proxy/proxy-rotator";
import { Semaphore } from "../../shared/utils/semaphore";
import { domainLimiter } from "./domain-limiter";
import { startGuardProxy, type GuardProxy } from "./guard-proxy";
import { isPublicHost } from "./url-guard";

export type PageFailureReason =
  | "blocked" // bot protection, CAPTCHA, 401/403/429
  | "not_found" // 404/410
  | "http_error" // any other 4xx/5xx
  | "dns" // the domain doesn't resolve
  | "network" // refused, reset, TLS
  | "timeout"
  | "empty" // loaded, but with no readable text
  | "unsafe" // resolves to a private address
  | "browser"; // our browser failed, not the site

export type FetchedPage = {
  ok: true;
  url: string;
  /** Where redirects ended up. */
  finalUrl: string;
  status: number;
  title: string;
  text: string;
  /** The first <h1>, usually the page's headline. */
  headline: string | null;
  /** Text of every visible h1 to h4, in page order. */
  headings: string[];
  links: PageLink[];
  /** Addresses of iframes and scripts, which show what a page embeds. */
  embeds: string[];
  /** schema.org data the page publishes for search engines, as JSON-LD. Only
   *  with the `structuredData` option. */
  structuredData?: unknown[];
  screenshot?: Buffer;
};

export type PageLink = { text: string; url: string };

export type PageFailure = {
  ok: false;
  url: string;
  reason: PageFailureReason;
  detail: string;
};

export type PageResult = FetchedPage | PageFailure;

type FetchOptions = {
  screenshot?: boolean;
  structuredData?: boolean;
  /** One visit from our own address: no proxy and no second try. For sites that
   *  don't like being read, where a "no" has to be taken as one. */
  once?: boolean;
};

const RETRYABLE: ReadonlySet<PageFailureReason> = new Set([
  "network",
  "timeout",
  "browser",
  "empty",
]);

/** Resources that don't affect a page's text. */
const SKIPPED_RESOURCES = new Set(["image", "media", "font"]);

const CHALLENGE_PATTERN =
  /just a moment\.\.\.|attention required! \| cloudflare|verify(?:ing)? (?:that )?you are (?:a )?human|checking your browser|enable javascript and cookies to continue|access denied|unusual traffic|press & hold/i;

/** Loads a page in a real browser and returns its visible text. A browser,
 *  not a plain fetch, because many marketing sites render client-side.
 *
 *  Never throws. Every way a scrape can go wrong comes back as a result with
 *  a reason, so one bad site can't take down the job that asked for it. */
export async function fetchPage(url: string, options: FetchOptions = {}): Promise<PageResult> {
  let result: PageResult = fail(url, "browser", "No attempt was made");
  const maxAttempts = options.once ? 1 : scraperConfig.maxAttempts;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (attempt > 1) await sleep(scraperConfig.retryDelayMs * (attempt - 1));

    const proxy = options.once ? null : proxyRotator.next();
    result = await attemptFetch(url, proxy, options);
    if (result.ok) return result;

    logger.warn("Page scrape failed", {
      url,
      reason: result.reason,
      detail: result.detail,
      attempt,
      ...(proxy ? { proxy: proxy.server } : {}),
    });

    const proxyMayBeAtFault = result.reason === "blocked" || result.reason === "network";
    if (proxy && proxyMayBeAtFault) proxyRotator.reportFailure(proxy);

    // Asking again from the same address after being blocked only makes it
    // worse. Another proxy is worth one more try.
    const canRetry =
      RETRYABLE.has(result.reason) || (result.reason === "blocked" && proxyRotator.size > 1);
    if (!canRetry) return result;
  }
  return result;
}

/** Several queues open pages. This caps the browsers of all of them together,
 *  so adding a scan type doesn't multiply memory use. */
const browserSlots = new Semaphore(scraperConfig.concurrency);

async function attemptFetch(
  url: string,
  proxy: Proxy | null,
  options: FetchOptions
): Promise<PageResult> {
  const release = await browserSlots.acquire();
  let browser: Browser | undefined;
  let budget: NodeJS.Timeout | undefined;
  let guard: GuardProxy | undefined;

  try {
    const { hostname } = new URL(url);
    if (!(await isPublicHost(hostname))) {
      return fail(url, "unsafe", "The domain resolves to a private address");
    }
    await domainLimiter.waitForTurn(hostname);

    // An outside proxy looks hosts up on its own network, not on ours
    guard = proxy ? undefined : await startGuardProxy();
    browser = await chromium.launch({
      headless: true,
      args: scraperConfig.launchArgs,
      timeout: scraperConfig.launchTimeoutMs,
      proxy: proxy ?? { server: guard!.server },
    });

    const visit = visitPage(browser, url, options);
    // If the budget wins the race, the visit rejects once the browser closes.
    visit.catch(() => undefined);
    return await Promise.race([
      visit,
      new Promise<PageResult>((resolve) => {
        budget = setTimeout(
          () => resolve(fail(url, "timeout", "The page took too long overall")),
          scraperConfig.pageBudgetMs
        );
      }),
    ]);
  } catch (error) {
    const failure = classifyError(url, error);
    // A refused tunnel looks like any other broken connection to the browser
    return failure.reason === "network" && guard?.refused.size
      ? fail(url, "unsafe", "The page led to a private address")
      : failure;
  } finally {
    clearTimeout(budget);
    await browser?.close().catch(() => undefined);
    guard?.close();
    release();
  }
}

async function visitPage(
  browser: Browser,
  url: string,
  options: FetchOptions
): Promise<PageResult> {
  const context = await browser.newContext({
    userAgent: getRandomUserAgent(browser.version()),
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    serviceWorkers: "block",
    acceptDownloads: false,
  });

  const checkedHosts = new Map<string, Promise<boolean>>();
  await context.route("**/*", async (route) => {
    const request = route.request();
    if (!options.screenshot && SKIPPED_RESOURCES.has(request.resourceType())) {
      return route.abort();
    }
    const { protocol, hostname } = new URL(request.url());
    if (protocol === "http:" || protocol === "https:") {
      const check = checkedHosts.get(hostname) ?? isPublicHost(hostname).catch(() => false);
      checkedHosts.set(hostname, check);
      if (!(await check)) return route.abort("accessdenied");
    }
    return route.continue();
  });
  await context.routeWebSocket(/.*/, (socket) => socket.close());

  const page = await context.newPage();
  const response = await page.goto(url, {
    timeout: scraperConfig.navigationTimeoutMs,
    waitUntil: "domcontentloaded",
  });
  if (!response) return fail(url, "network", "The site sent no response");

  // Redirects aren't re-checked by context.route, so check where we landed
  // before reading anything from the page.
  if (!(await landedOnPublicHost(response))) {
    return fail(url, "unsafe", "The page redirected to a private address");
  }

  await page
    .waitForLoadState("networkidle", { timeout: scraperConfig.settleTimeoutMs })
    .catch(() => undefined); // Pages with constant polling never go idle

  const structuredData = options.structuredData ? await readStructuredData(page) : undefined;
  const content = await readPage(page);
  const failure = classifyResponse(url, response.status(), content.title, content.text);
  if (failure) return failure;

  return {
    ok: true,
    url,
    finalUrl: page.url(),
    status: response.status(),
    ...content,
    ...(structuredData ? { structuredData } : {}),
    ...(options.screenshot ? { screenshot: await page.screenshot() } : {}),
  };
}

type PageContent = Pick<
  FetchedPage,
  "title" | "text" | "headline" | "headings" | "links" | "embeds"
>;

/** Reads the page after removing noise. Runs inside the browser, so it can't
 *  use anything from this file except its arguments. */
async function readPage(page: Page): Promise<PageContent> {
  return page.evaluate(
    ({ noise, rotating }) => {
      const textOf = (element: Element | null) =>
        ((element as HTMLElement | null)?.innerText ?? "").replace(/\s+/g, " ").trim();
      const embeds = [
        ...document.querySelectorAll<HTMLIFrameElement | HTMLScriptElement>(
          "iframe[src], script[src]"
        ),
      ].map((element) => element.src);

      document.querySelectorAll(noise).forEach((element) => element.remove());
      const pageLength = document.body?.innerText.length ?? 0;
      document.querySelectorAll<HTMLElement>(rotating).forEach((element) => {
        const isContent =
          element.contains(document.querySelector("h1")) ||
          /[$€£₦₹¥]\s?\d/.test(element.innerText) ||
          element.innerText.length > pageLength / 2;
        if (!isContent) element.remove();
      });

      return {
        title: document.title,
        text: (document.body?.innerText ?? "").trim(),
        headline: textOf(document.querySelector("h1")) || null,
        headings: [...document.querySelectorAll("h1, h2, h3, h4")]
          .map(textOf)
          .filter(Boolean)
          .slice(0, 200),
        links: [...document.querySelectorAll<HTMLAnchorElement>("a[href]")]
          .map((link) => ({ text: link.innerText.trim(), url: link.href }))
          .filter((link) => /^https?:/.test(link.url))
          .slice(0, 2_000),
        embeds: [...new Set(embeds)].filter((url) => /^https?:/.test(url)).slice(0, 300),
      };
    },
    { noise: NOISE_SELECTORS, rotating: ROTATING_SELECTORS }
  );
}

/** Collects JSON-LD blocks, and reviews marked up in the HTML itself
 *  (microdata) in the same form. */
async function readStructuredData(page: Page): Promise<unknown[]> {
  const { blocks, marked } = await page.evaluate(() => {
    const propsOf = (item: Element) => {
      const props: Record<string, string> = {};
      item.querySelectorAll("[itemprop]").forEach((element) => {
        const name = element.getAttribute("itemprop") ?? "";
        const value =
          element.getAttribute("content") ??
          element.getAttribute("datetime") ??
          (element as HTMLElement).innerText;
        if (value && !(name in props)) props[name] = value.trim();
      });
      return props;
    };
    return {
      blocks: [...document.querySelectorAll('script[type="application/ld+json"]')].map(
        (script) => script.textContent ?? ""
      ),
      marked: [...document.querySelectorAll('[itemtype$="schema.org/Review"]')].map((item) => ({
        "@type": "Review",
        "@id": item.id || undefined,
        ...propsOf(item),
      })),
    };
  });
  return [
    ...blocks.flatMap((block): unknown[] => {
      try {
        return [JSON.parse(block)];
      } catch {
        return []; // Sites do publish broken blocks
      }
    }),
    ...marked,
  ];
}

async function landedOnPublicHost(response: Response): Promise<boolean> {
  if (scraperConfig.allowPrivateHosts) return true;

  for (let request = response.request(); ;) {
    if (!(await isPublicHost(new URL(request.url()).hostname))) return false;
    const previous = request.redirectedFrom();
    if (!previous) return true;
    request = previous;
  }
}

function classifyResponse(
  url: string,
  status: number,
  title: string,
  text: string
): PageFailure | null {
  // Challenge pages are short. A long article that mentions one isn't one.
  if (text.length < 2_000 && CHALLENGE_PATTERN.test(`${title}\n${text}`)) {
    return fail(url, "blocked", `Bot protection page (HTTP ${status})`);
  }
  if (status === 401 || status === 403 || status === 429) {
    return fail(url, "blocked", `HTTP ${status}`);
  }
  if (status === 404 || status === 410) return fail(url, "not_found", `HTTP ${status}`);
  if (status >= 400) return fail(url, "http_error", `HTTP ${status}`);
  if (!text) return fail(url, "empty", "The page had no readable text");
  return null;
}

function classifyError(url: string, error: unknown): PageFailure {
  const message = error instanceof Error ? error.message : String(error);
  const detail = message.split("\n")[0]!.slice(0, 200);

  if (/ERR_NAME_NOT_RESOLVED|ENOTFOUND|EAI_AGAIN/.test(message)) return fail(url, "dns", detail);
  if (/ERR_ACCESS_DENIED/.test(message)) {
    return fail(url, "unsafe", "The page led to a private address");
  }
  if (/ERR_TIMED_OUT|Timeout \d+ms exceeded/.test(message)) return fail(url, "timeout", detail);
  if (/net::ERR_/.test(message)) return fail(url, "network", detail);
  return fail(url, "browser", detail);
}

function fail(url: string, reason: PageFailureReason, detail: string): PageFailure {
  return { ok: false, url, reason, detail };
}
