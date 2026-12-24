/** Reduces anything a user might paste to the bare hostname, so
 *  "https://www.rivalco.com/pricing" and "rivalco.com" are the same tracked
 *  domain. Returns null when it isn't a domain. The server's
 *  shared/utils/domainParser.ts has the final say; this gives instant feedback. */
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

  const label = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
  const isDomain = new RegExp(`^(?:${label}\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`);
  return isDomain.test(domain) ? domain : null;
}
