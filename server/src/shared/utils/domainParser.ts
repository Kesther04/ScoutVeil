import { AppError } from "./appError";

/**
 * Parses and cleans user input into a normalized domain (e.g. "stripe.com")
 */
export function extractDomain(input: string): string {
  try {
    // Add protocol if missing so the URL constructor can parse it properly
    const urlString = input.startsWith("http://") || input.startsWith("https://")
      ? input
      : `https://${input}`;

    const parsed = new URL(urlString);
    let hostname = parsed.hostname.toLowerCase();

    // Remove 'www.' prefix for standard domain comparison
    if (hostname.startsWith("www.")) {
      hostname = hostname.slice(4);
    }

    if (!hostname.includes(".")) {
      throw new Error("Invalid domain structure");
    }

    return hostname;
  } catch {
    throw new AppError("Invalid domain or URL format provided.", 400);
  }
}

/**
 * Ensures a URL string has a valid http/https scheme before Playwright navigation
 */
export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}