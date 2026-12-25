import type { Certificate, CertifiedHost, HostHint } from "./subdomain.types";

const HOSTNAME = /^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/;

/** The hostnames under a domain that certificates were issued for. */
export function collectHosts(domain: string, certificates: Certificate[]): CertifiedHost[] {
  const hosts = new Map<string, CertifiedHost>();
  for (const { names, issuedAt, expiresAt } of certificates) {
    for (const name of names) {
      // "*.eu.rival.com" shows that eu.rival.com is in use
      const hostname = name.trim().toLowerCase().replace(/^\*\./, "");
      const isSubdomain = hostname.endsWith(`.${domain}`) && hostname !== `www.${domain}`;
      if (!isSubdomain || hostname.length > 253 || !HOSTNAME.test(hostname)) continue;

      const known = hosts.get(hostname);
      hosts.set(hostname, {
        hostname,
        firstCertAt: known && known.firstCertAt < issuedAt ? known.firstCertAt : issuedAt,
        certExpiresAt: known && known.certExpiresAt > expiresAt ? known.certExpiresAt : expiresAt,
      });
    }
  }
  return [...hosts.values()];
}

const HINTS: [words: string[], hint: HostHint][] = [
  [["sso", "saml", "okta", "scim"], { meaning: "single sign-on", isNotable: true }],
  [["enterprise", "business"], { meaning: "an enterprise offering", isNotable: true }],
  [["trust", "compliance"], { meaning: "a security and compliance page", isNotable: true }],
  [["partner", "partners", "reseller"], { meaning: "a partner program", isNotable: true }],
  [["ai", "copilot", "assistant", "mcp"], { meaning: "an AI product", isNotable: true }],
  [["mobile", "ios", "android"], { meaning: "a mobile app", isNotable: true }],
  [["marketplace", "store", "shop"], { meaning: "a marketplace or store", isNotable: true }],
  [["beta", "preview", "labs", "alpha"], { meaning: "something being tried out", isNotable: true }],
  [["eu", "us", "uk", "apac", "ca", "au"], { meaning: "a regional deployment", isNotable: true }],
  [["api", "developer", "developers", "webhooks"], { meaning: "an API", isNotable: true }],
  [
    ["staging", "stage", "dev", "test", "sandbox", "qa", "uat", "demo"],
    { meaning: "a test environment", isNotable: false },
  ],
  [["status"], { meaning: "a status page", isNotable: false }],
  [["docs", "help", "support", "kb"], { meaning: "help or documentation", isNotable: false }],
  [["blog", "careers", "jobs", "go", "info"], { meaning: "a marketing site", isNotable: false }],
];

/** Reads the words in a hostname: "sso-eu.rival.com" → single sign-on. A test
 *  environment is just that, whatever else its name says. */
export function readHint(hostname: string, domain: string): HostHint | null {
  const words = new Set(hostname.slice(0, -(domain.length + 1)).split(/[.\-_\d]+/));
  const found = HINTS.filter(([keywords]) => keywords.some((word) => words.has(word)));
  const testing = found.find(([, { meaning }]) => meaning === "a test environment");
  return (testing ?? found[0])?.[1] ?? null;
}

/** "pr-412.preview.rival.com" and "pr-413.preview.rival.com" are one pattern.
 *  Null for names that don't look machine-made. */
export function generatedPattern(hostname: string): string | null {
  const pattern = hostname.replace(/(?=[a-f]*\d)[0-9a-f]{8,}|\d+/g, "#");
  return pattern === hostname ? null : pattern;
}
