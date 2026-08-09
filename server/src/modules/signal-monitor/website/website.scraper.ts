// import { chromium, Browser } from "playwright";
// import { getRandomUserAgent } from "../../../shared/utils/userAgentRotator";
// import { normalizeUrl } from "../../../shared/utils/domainParser";

// let browserInstance: Browser | null = null;

// async function getBrowser(): Promise<Browser> {
//   if (!browserInstance || !browserInstance.isConnected()) {
//     browserInstance = await chromium.launch({
//       headless: true,
//       args: ["--no-sandbox", "--disable-setuid-sandbox"],
//     });
//   }
//   return browserInstance;
// }

// export async function scrapeWebsitePage(targetUrl: string): Promise<string> {
//   const browser = await getBrowser();
//   const validUrl = normalizeUrl(targetUrl);

//   // Use rotated User-Agent for every isolated context
//   const context = await browser.newContext({
//     userAgent: getRandomUserAgent(),
//     viewport: { width: 1440, height: 900 },
//   });

//   const page = await context.newPage();

//   try {
//     await page.goto(validUrl, { waitUntil: "networkidle", timeout: 30000 });

//     await page.evaluate(() => {
//       const selectors = [
//         "script",
//         "style",
//         "noscript",
//         "svg",
//         "iframe",
//         "#onetrust-consent-sdk",
//         ".cookie-banner",
//         "#intercom-container",
//       ];
//       selectors.forEach((s) =>
//         document.querySelectorAll(s).forEach((el) => el.remove())
//       );
//     });

//     const bodyText = await page.innerText("body");
//     return bodyText.replace(/\s+/g, " ").trim();
//   } finally {
//     await context.close();
//   }
// }

// src/modules/signal-monitor/website/website.scraper.ts
import { chromium } from "playwright";
import { scraperConfig } from "../../../config/scraper";
import { logger } from "../../../shared/utils/logger";
import type { WebsitePageType } from "../../../shared/utils/domainParser";

export type ScrapedPage = {
  pageType: WebsitePageType;
  url: string;
  textContent: string;
};

/** Loads a single page with a headless browser and returns its visible
 *  text content. Playwright over a plain fetch because pricing pages are
 *  frequently client-rendered — a raw HTML fetch would just see an empty
 *  shell for a lot of modern SaaS marketing sites. Returns null on any
 *  failure (timeout, 404, DNS) so one broken page doesn't take down the
 *  whole scan run for a competitor. */
export async function scrapePage(
  pageType: WebsitePageType,
  url: string
): Promise<ScrapedPage | null> {
  const browser = await chromium.launch(scraperConfig.launchOptions);

  try {
    const context = await browser.newContext({
      userAgent: scraperConfig.userAgent,
    });
    const page = await context.newPage();

    await page.goto(url, {
      timeout: scraperConfig.navigationTimeoutMs,
      waitUntil: "domcontentloaded",
    });

    const textContent = await page.evaluate(
      () => document.body?.innerText ?? ""
    );

    return { pageType, url, textContent: textContent.trim() };
  } catch (error) {
    logger.warn(`Failed to scrape ${pageType} page`, { url, error });
    return null;
  } finally {
    await browser.close();
  }
}
