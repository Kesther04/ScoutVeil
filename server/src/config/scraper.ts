import { env } from "./env";

/** Everything tunable about scraping, in one place. */
export const scraperConfig = {
  launchArgs: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage", // Containers often have a tiny /dev/shm
    "--disable-gpu",
    "--no-first-run",
    // WebRTC would otherwise go around the guard proxy
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    "--webrtc-ip-handling-policy=disable_non_proxied_udp",
    // Cuts memory use on small hosts. Stable here because every page visit
    // gets its own short-lived browser.
    ...(env.SCRAPER_LOW_MEMORY ? ["--no-zygote", "--single-process"] : []),
  ],
  concurrency: env.SCRAPER_CONCURRENCY,
  launchTimeoutMs: 20_000,
  navigationTimeoutMs: 20_000,
  /** Extra time for client-rendered pages to finish loading content. */
  settleTimeoutMs: 6_000,
  /** Hard stop for one page visit, whatever the page is doing. */
  pageBudgetMs: 60_000,

  /** Tries per page within one scan. The queue retries whole scans later. */
  maxAttempts: 2,
  retryDelayMs: 3_000,

  /** Minimum gap between two visits to the same domain. */
  perDomainDelayMs: 3_000,

  proxies: (env.SCRAPER_PROXIES ?? "")
    .split(",")
    .map((proxy) => proxy.trim())
    .filter(Boolean),
  /** How long a proxy is rested after a block or connection failure. */
  proxyCooldownMs: 10 * 60 * 1000,

  allowPrivateHosts: env.SCRAPER_ALLOW_PRIVATE_HOSTS,
};
