import { fetchPage, type PageResult } from "../../../infrastructure/scraper/page-fetcher";
import { buildPageUrls, type WebsitePageType } from "../../../shared/utils/domainParser";

/** Fetches one of a competitor's tracked pages. */
export async function scrapePage(domain: string, pageType: WebsitePageType): Promise<PageResult> {
  const url = buildPageUrls(domain)[pageType];
  let result = await fetchPage(url);

  // Some sites only answer on "www.", with no redirect from the bare domain.
  if (!result.ok && (result.reason === "dns" || result.reason === "network")) {
    const withWww = await fetchPage(url.replace("https://", "https://www."));
    if (withWww.ok) result = withWww;
  }

  // A site without a pricing page often redirects to its homepage. Storing
  // that as "pricing" would report every homepage edit as a pricing change.
  if (result.ok && pageType === "pricing" && new URL(result.finalUrl).pathname === "/") {
    return { ok: false, url, reason: "not_found", detail: "Redirected to the homepage" };
  }
  return result;
}
