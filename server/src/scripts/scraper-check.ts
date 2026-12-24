/** Tries the scraper against real sites, without touching the database.
 *    npm run scraper:check                 five very different defaults
 *    npm run scraper:check -- acme.com ... your own */
import "dotenv/config"; // first: Playwright reads its browser path from the env on import
import { mkdtemp, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { fetchPage } from "../infrastructure/scraper/page-fetcher";

const DEFAULT_SITES = [
  "https://linear.app/pricing", // client-rendered app site
  "https://www.crayon.co/", // marketing CMS
  "https://basecamp.com/pricing", // plain server-rendered HTML
  "https://en.wikipedia.org/wiki/Competitive_intelligence", // very long page
  "https://news.ycombinator.com/", // table layout, changes constantly
];

async function main() {
  const args = process.argv.slice(2);
  const urls = args.length
    ? args.map((arg) => (arg.includes("://") ? arg : `https://${arg}`))
    : DEFAULT_SITES;
  const folder = await mkdtemp(join(tmpdir(), "scoutveil-scrape-"));

  await Promise.all(
    urls.map(async (url) => {
      const startedAt = Date.now();
      const result = await fetchPage(url, { screenshot: true });
      const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);

      if (!result.ok) {
        console.log(`FAIL  ${url}  ${seconds}s  ${result.reason}: ${result.detail}`);
        return;
      }
      const name = new URL(url).hostname;
      await writeFile(join(folder, `${name}.txt`), result.text);
      if (result.screenshot) await writeFile(join(folder, `${name}.png`), result.screenshot);
      const lines = result.text.split("\n").filter((line) => line.trim()).length;
      console.log(`OK    ${url}  ${seconds}s  ${lines} lines  "${result.title}"`);
    })
  );
  console.log(`\nText and screenshots saved in ${folder}`);
}

void main();
