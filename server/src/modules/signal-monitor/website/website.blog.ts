import type { FetchedPage } from "../../../infrastructure/scraper/page-fetcher";
import { stripUrl } from "../../../shared/utils/siteLinks";
import type { BlogPost } from "./website.types";

const NOT_A_POST =
  /\/(?:category|categories|tags?|topics?|authors?|page|search|archive|feed)(?:\/|$)/i;
/** "Jan 5, 2026" alone, or after a name as in "Ada Lovelace · Jan 5, 2026". */
const BYLINE = /(?:^|[·•|–—-])\s*(?:\p{L}{3,9}\.? \d{1,2}|\d{1,2} \p{L}{3,9}\.?),? \d{4}$/u;
const CALL_TO_ACTION = /^(?:read|learn|see|view|continue)\b.{0,20}$/i;

/** Finds the posts a blog index links to, in page order. */
export function extractPosts(page: FetchedPage): BlogPost[] {
  const blog = new URL(page.finalUrl);
  const root = blog.pathname.replace(/\/+$/, "");
  const headings = new Set(page.headings);
  const found: (BlogPost & { isHeading: boolean })[] = [];

  for (const link of page.links) {
    const { hostname, pathname } = new URL(link.url);
    const slug = pathname.replace(/\/+$/, "").split("/").pop() ?? "";
    const isBelowBlog = hostname === blog.hostname && pathname.startsWith(`${root}/`);
    // Without a "/blog/" prefix to go by, only a slug like "how-we-did-it" counts.
    const looksLikePost = root ? slug.length > 3 : slug.split("-").length >= 3;
    if (!isBelowBlog || !looksLikePost || NOT_A_POST.test(pathname)) continue;

    const url = stripUrl(link.url).replace(/\/+$/, "");
    const title = pickTitle(link.text, headings);
    if (title) found.push({ url, ...title });
  }

  // Where posts are marked up as headings, links above the first one are menus
  const isMarkedUp = found.filter(({ isHeading }) => isHeading).length >= 3;
  const start = isMarkedUp ? found.findIndex(({ isHeading }) => isHeading) : 0;
  const posts = new Map<string, BlogPost>();
  for (const { url, title, isHeading } of found.slice(start)) {
    // "Product launches" that isn't a heading there is a category
    if (isMarkedUp && !isHeading && title.split(" ").length < 4) continue;
    if (isHeading || !posts.has(url)) posts.set(url, { url, title });
  }
  return [...posts.values()].slice(0, 100);
}

/** A card's link text is often "Product / How we did it / Jan 5 / Read more". */
function pickTitle(
  text: string,
  headings: Set<string>
): { title: string; isHeading: boolean } | null {
  const lines = text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line && !CALL_TO_ACTION.test(line) && !BYLINE.test(line));
  const heading = lines.find((line) => headings.has(line));
  const longest = [...lines].sort((a, b) => b.length - a.length)[0];
  const title = heading ?? longest;
  if (!title || title.split(" ").length < 2) return null;
  return { title: title.slice(0, 200), isHeading: heading !== undefined };
}

/** Posts that weren't there before. Only those listed above a post we already
 *  know: anything below the last known one is an older post that moved up
 *  onto the page, not a new one. */
export function findNewPosts(previous: BlogPost[], next: BlogPost[]): BlogPost[] {
  if (previous.length === 0) return [];
  // Titles too, so a site that changes its URLs doesn't republish everything
  const known = new Set(previous.flatMap(({ url, title }) => [url, title.toLowerCase()]));
  const isKnown = ({ url, title }: BlogPost) => known.has(url) || known.has(title.toLowerCase());
  const lastKnown = next.map(isKnown).lastIndexOf(true);
  const candidates = lastKnown === -1 ? next : next.slice(0, lastKnown);
  return candidates.filter((post) => !isKnown(post));
}
