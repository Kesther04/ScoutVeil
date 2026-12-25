/** Cookie banners and chat widgets come and go between visits and would show
 *  up as changes the competitor never made. */
export const NOISE_SELECTORS = [
  "noscript",
  "iframe",
  "[aria-label*='cookie' i]",
  "#onetrust-consent-sdk",
  "#CybotCookiebotDialog",
  "#usercentrics-root",
  "#hubspot-messages-iframe-container",
  "#intercom-container",
  ".intercom-lightweight-app",
  "[class*='cookie-banner']",
  "[id*='cookie-banner']",
  "[class*='cookie-consent']",
  "[id*='cookie-consent']",
  "ins.adsbygoogle",
  "[id^='google_ads']",
  "[id^='div-gpt-ad']",
  "[data-ad-slot]",
  "[aria-label='Advertisement' i]",
].join(",");

/** Content that rotates by itself. The names are only a hint, so an element
 *  is kept when it holds the headline, a price or most of the page. */
export const ROTATING_SELECTORS = [
  "[aria-roledescription='carousel']",
  "[class*='carousel' i]",
  "[class*='testimonial' i]",
  "[class*='marquee' i]",
  "[class*='slider' i]",
  "[class*='countdown' i]",
  "[role='timer']",
  ".swiper",
  "marquee",
].join(",");
