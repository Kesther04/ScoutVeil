import {
  fetchPage,
  type FetchedPage,
  type PageResult,
} from "../../../infrastructure/scraper/page-fetcher";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { findLink, isOnSite } from "../../../shared/utils/siteLinks";

const PAGE_LINKS = {
  pricing: {
    path: /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:pricing|plans|plans-and-pricing|pricing-plans)\/?$/i,
    text: /^(?:pricing|plans|plans (?:&|and) pricing|see pricing|view pricing)$/i,
  },
  blog: {
    path: /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:resources\/)?blog\/?$/i,
    text: /^(?:the )?(?:[\w-]+ )?blog$/i,
  },
};

export async function scrapeHomepage(domain: string): Promise<PageResult> {
  return fetchWithWwwFallback(`https://${domain}/`);
}

/** Fetches a page other than the homepage. Uses the address the homepage
 *  links to, then the usual one, since "/pricing" isn't always it. */
export async function scrapePage(
  domain: string,
  pageType: Exclude<WebsitePageType, "homepage">,
  homepage: FetchedPage | null
): Promise<PageResult> {
  const homeHost = homepage ? new URL(homepage.finalUrl).hostname : undefined;
  const ownLinks = (homepage?.links ?? []).filter(({ url }) => isOnSite(url, domain, homeHost));
  const linked = findLink(ownLinks, PAGE_LINKS[pageType]);
  const guess = `https://${homeHost ?? domain}/${pageType}`;
  const candidates = [...new Set([linked, guess].filter((url) => url !== undefined))];

  let result!: PageResult;
  for (const url of candidates) {
    result = await fetchWithWwwFallback(url);
    // A site without such a page often redirects to its homepage. Storing
    // that would report every homepage edit as a change to this page.
    if (result.ok && isHomepage(result.finalUrl, domain, homepage)) {
      result = { ok: false, url, reason: "not_found", detail: "Redirected to the homepage" };
    }
    if (result.ok || result.reason !== "not_found") return result;
  }
  return result;
}

function isHomepage(url: string, domain: string, homepage: FetchedPage | null): boolean {
  const normalize = (value: string) => {
    const { hostname, pathname } = new URL(value);
    return hostname.replace(/^www\./, "") + pathname.replace(/\/+$/, "");
  };
  return [`https://${domain}/`, homepage?.finalUrl]
    .filter((home) => home !== undefined)
    .some((home) => normalize(home) === normalize(url));
}

/** Some sites only answer on "www.", with no redirect from the bare domain. */
async function fetchWithWwwFallback(url: string): Promise<PageResult> {
  const result = await fetchPage(url);
  const isUnreachable = !result.ok && (result.reason === "dns" || result.reason === "network");
  if (!isUnreachable || new URL(url).hostname.startsWith("www.")) return result;

  const withWww = await fetchPage(url.replace("https://", "https://www."));
  return withWww.ok ? withWww : result;
}
