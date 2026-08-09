// import { AppError } from "./appError";

// /**
//  * Parses and cleans user input into a normalized domain (e.g. "stripe.com")
//  */
// export function extractDomain(input: string): string {
//   try {
//     // Add protocol if missing so the URL constructor can parse it properly
//     const urlString = input.startsWith("http://") || input.startsWith("https://")
//       ? input
//       : `https://${input}`;

//     const parsed = new URL(urlString);
//     let hostname = parsed.hostname.toLowerCase();

//     // Remove 'www.' prefix for standard domain comparison
//     if (hostname.startsWith("www.")) {
//       hostname = hostname.slice(4);
//     }

//     if (!hostname.includes(".")) {
//       throw new Error("Invalid domain structure");
//     }

//     return hostname;
//   } catch {
//     throw new AppError("Invalid domain or URL format provided.", 400);
//   }
// }

// /**
//  * Ensures a URL string has a valid http/https scheme before Playwright navigation
//  */
// export function normalizeUrl(url: string): string {
//   const trimmed = url.trim();
//   if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
//     return trimmed;
//   }
//   return `https://${trimmed}`;
// }

// src/shared/utils/domainParser.ts

/** Strips protocol, www, trailing slash — mirrors the frontend's
 *  normalizeDomain so "https://www.rivalco.com/" and "rivalco.com"
 *  are always treated as the same tracked competitor. */
export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

export function isValidDomain(input: string): boolean {
  const domain = normalizeDomain(input);
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(
    domain
  );
}

export type WebsitePageType = "homepage" | "pricing";

/** v1 best-effort URL guesses for the pages we scan. No page-discovery
 *  yet — if a competitor's pricing page lives somewhere unusual, the
 *  scraper will just fail that page and move on. */
export function buildPageUrls(domain: string): Record<WebsitePageType, string> {
  const clean = normalizeDomain(domain);
  return {
    homepage: `https://${clean}`,
    pricing: `https://${clean}/pricing`,
  };
}
