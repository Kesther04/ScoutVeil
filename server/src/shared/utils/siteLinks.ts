import type { PageLink } from "../../infrastructure/scraper/page-fetcher";

/** True when the URL is on the competitor's own domain or a subdomain of it.
 *  `alsoOwn` covers a site that redirects to a different domain. */
export function isOnSite(url: string, domain: string, alsoOwn?: string): boolean {
  const { hostname } = new URL(url);
  return [domain, alsoOwn?.replace(/^www\./, "")].some(
    (own) => own !== undefined && (hostname === own || hostname.endsWith(`.${own}`))
  );
}

/** Finds the page a site links to under one of the usual names. The path is
 *  tried first because link texts are often marketing copy. The shortest path
 *  wins, so "/pricing" beats "/pricing/enterprise". */
export function findLink(
  links: PageLink[],
  match: { path: RegExp; text: RegExp }
): string | undefined {
  const byLength = (a: PageLink, b: PageLink) => a.url.length - b.url.length;
  const byPath = links.filter(({ url }) => match.path.test(pathOrSubdomain(url))).sort(byLength);
  const byText = links.filter(({ text }) => match.text.test(text)).sort(byLength);
  const found = byPath[0] ?? byText[0];
  return found && stripUrl(found.url);
}

/** Drops the query and fragment, which only carry tracking and scroll state. */
export function stripUrl(url: string): string {
  const { origin, pathname } = new URL(url);
  return origin + pathname;
}

/** "blog.rival.com/" counts as "/blog", like "rival.com/blog". */
function pathOrSubdomain(url: string): string {
  const { hostname, pathname } = new URL(url);
  return pathname === "/" ? `/${hostname.split(".")[0]}` : pathname;
}
