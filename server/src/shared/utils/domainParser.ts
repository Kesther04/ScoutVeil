import { isIP } from "net";

/** Reduces anything a user might paste (a full URL, "www." prefix, path, port,
 *  capitals) to the bare hostname that identifies a competitor, so
 *  "https://www.Crayon.co/pricing" and "crayon.co" are the same one. Returns
 *  null when it isn't a public domain name. Other subdomains are kept:
 *  "app.crayon.co" really is a different site. Mirrored by the client's
 *  shared/utils/formatDomain.ts. */
export function parseDomain(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes("@")) return null;

  let hostname: string;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  } catch {
    return null;
  }

  const withoutWww = hostname.replace(/^www\./, "");
  const domain = withoutWww.includes(".") ? withoutWww : hostname;

  if (isIP(domain) || domain.length > 253) return null;
  const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
  const isDomain = new RegExp(`^(?:${label}\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`);
  return isDomain.test(domain) ? domain : null;
}

export type WebsitePageType = "homepage" | "pricing";

/** Best-effort URL guesses for the pages we scan. There's no page discovery
 *  yet, so an unusual pricing URL is reported as "not found". */
export function buildPageUrls(domain: string): Record<WebsitePageType, string> {
  return {
    homepage: `https://${domain}/`,
    pricing: `https://${domain}/pricing`,
  };
}
