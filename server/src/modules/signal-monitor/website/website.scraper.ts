import { chromium, Browser } from "playwright";
import { getRandomUserAgent } from "../../../shared/utils/userAgentRotator";
import { normalizeUrl } from "../../../shared/utils/domainParser";

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserInstance || !browserInstance.isConnected()) {
    browserInstance = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  }
  return browserInstance;
}

export async function scrapeWebsitePage(targetUrl: string): Promise<string> {
  const browser = await getBrowser();
  const validUrl = normalizeUrl(targetUrl);

  // Use rotated User-Agent for every isolated context
  const context = await browser.newContext({
    userAgent: getRandomUserAgent(),
    viewport: { width: 1440, height: 900 },
  });

  const page = await context.newPage();

  try {
    await page.goto(validUrl, { waitUntil: "networkidle", timeout: 30000 });

    await page.evaluate(() => {
      const selectors = [
        "script",
        "style",
        "noscript",
        "svg",
        "iframe",
        "#onetrust-consent-sdk",
        ".cookie-banner",
        "#intercom-container",
      ];
      selectors.forEach((s) =>
        document.querySelectorAll(s).forEach((el) => el.remove())
      );
    });

    const bodyText = await page.innerText("body");
    return bodyText.replace(/\s+/g, " ").trim();
  } finally {
    await context.close();
  }
}