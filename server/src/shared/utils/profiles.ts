import type { PageLink } from "../../infrastructure/scraper/page-fetcher";

/** Sites where a competitor can have a page of its own. Mirrored by the client. */
export const PROFILE_SITES = ["g2", "capterra", "linkedin", "x", "bluesky"] as const;
export type ProfileSite = (typeof PROFILE_SITES)[number];

/** Missing: not known yet. Null: the user said there isn't one. */
export type Profiles = Partial<Record<ProfileSite, string | null>>;

/** Addresses on X that look like an account but aren't. */
const X_PAGES = /^(?:home|share|intent|search|explore|login|i|hashtag|settings)$/i;

/** For each site: its hosts, and how to turn a path into the page's address. */
const SITES: Record<ProfileSite, { host: RegExp; toUrl: (path: string) => string | null }> = {
  g2: {
    host: /^(?:www\.)?g2\.com$/,
    toUrl: (path) => {
      const slug = /^\/products\/([\w-]+)/.exec(path)?.[1];
      return slug ? `https://www.g2.com/products/${slug}/reviews` : null;
    },
  },
  capterra: {
    host: /^(?:www\.)?capterra\.com$/,
    toUrl: (path) => {
      const [, id, name] = /^\/(?:p|software)\/(\d+)\/([\w-]+)/.exec(path) ?? [];
      return id ? `https://www.capterra.com/p/${id}/${name}/reviews/` : null;
    },
  },
  linkedin: {
    host: /^(?:[a-z]{2,3}\.)?linkedin\.com$/,
    toUrl: (path) => {
      const name = /^\/company\/([\w%.-]+)/.exec(path)?.[1];
      return name ? `https://www.linkedin.com/company/${name}` : null;
    },
  },
  x: {
    host: /^(?:www\.|mobile\.)?(?:x|twitter)\.com$/,
    toUrl: (path) => {
      const name = /^\/@?(\w{1,15})\/?$/.exec(path)?.[1];
      return name && !X_PAGES.test(name) ? `https://x.com/${name}` : null;
    },
  },
  bluesky: {
    host: /^bsky\.app$/,
    toUrl: (path) => {
      const name = /^\/profile\/([\w.:-]+)/.exec(path)?.[1];
      return name ? `https://bsky.app/profile/${name}` : null;
    },
  },
};

/** The canonical address of a profile, or null when the URL isn't one. */
export function parseProfile(site: ProfileSite, value: string): string | null {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return SITES[site].host.test(url.hostname) ? SITES[site].toUrl(url.pathname) : null;
  } catch {
    return null;
  }
}

/** Profiles a homepage links to. A page can link to other companies' as well,
 *  so the one linked most counts, and the first of equals. */
export function findProfiles(links: PageLink[]): Profiles {
  const found: Profiles = {};
  for (const site of PROFILE_SITES) {
    const counts = new Map<string, number>();
    for (const { url } of links) {
      const profile = parseProfile(site, url);
      if (profile) counts.set(profile, (counts.get(profile) ?? 0) + 1);
    }
    const [best] = [...counts].sort((a, b) => b[1] - a[1]);
    if (best) found[site] = best[0];
  }
  return found;
}
