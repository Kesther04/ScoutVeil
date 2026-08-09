// src/config/scraper.ts

/** Playwright launch + navigation config for the website signal scraper.
 *  Kept in one place so timeouts/UA can be tuned without touching
 *  scraping logic. */
export const scraperConfig = {
  launchOptions: {
    headless: true,
  },
  navigationTimeoutMs: 20_000,
  userAgent:
    "Mozilla/5.0 (compatible; ScoutVeilBot/1.0; +https://scoutveil.app/bot)",
  /** Per-competitor pause between homepage and pricing page scrape, so a
   *  single scan run doesn't hammer one domain twice back to back. */
  perPageDelayMs: 1_500,
};
