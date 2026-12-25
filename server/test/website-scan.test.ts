import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, mock, test } from "node:test";
import { scraperConfig } from "../src/config/scraper";
import * as pageFetcher from "../src/infrastructure/scraper/page-fetcher";
import { websiteService } from "../src/modules/signal-monitor/website/website.service";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

/** A real site in a real browser, which this test edits between scans. */
let server: Server;
let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let visits = 0;

const site = {
  headline: "Analytics for startups",
  price: "$49",
  extraPlan: "",
  posts: ["How we cut costs"],
};

const QUOTES = ["Best tool ever, says Ann", "Saved us weeks, says Bo", "Love it, says Cy"];

/** Everything here is different on each visit, without the site changing. */
const noise = () => {
  visits++;
  return `
    <div class="cookie-banner">We use cookies ${visits}</div>
    <div class="testimonial-carousel">${QUOTES[visits % 3]}</div>
    <p>${QUOTES[(visits + 1) % 3]}</p>
    <p>Updated ${visits} minutes ago</p>
    <ins class="adsbygoogle">Ad number ${visits}</ins>
    <footer>© ${2000 + visits} Rival</footer>`;
};

function render(path: string): string | null {
  switch (path) {
    case "/":
      return `<nav><a href="/plans">Pricing</a><a href="/blog">Blog</a></nav>
        <h1>${site.headline}</h1><p>Built for founders</p>${noise()}`;
    case "/plans":
      return `<h1>Pricing</h1><h3>Orbit</h3><p>${site.price} / month</p>
        ${site.extraPlan}${noise()}`;
    case "/blog":
      return `<h1>Blog</h1>${site.posts
        .map((title) => `<a href="/blog/${title.replace(/\W+/g, "-")}"><h2>${title}</h2></a>`)
        .join("")}${noise()}`;
    default:
      return null;
  }
}

before(async () => {
  Object.assign(scraperConfig, {
    allowPrivateHosts: true,
    perDomainDelayMs: 0,
    retryDelayMs: 0,
    settleTimeoutMs: 1_000,
  });
  server = createServer((req, res) => {
    const body = render(req.url ?? "/");
    res.writeHead(body ? 200 : 404, { "Content-Type": "text/html" });
    res.end(`<!doctype html><title>Rival</title><body>${body ?? "Missing"}</body>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  // Real fetches, with rival.example pointed at the local server
  const original = pageFetcher.fetchPage;
  const toLocal = (url: string) => url.replace("https://rival.example", local);
  const toPublic = (url: string) => url.replace(local, "https://rival.example");
  mock.method(pageFetcher, "fetchPage", async (url: string) => {
    const result = await original(toLocal(url));
    if (!result.ok) return result;
    return {
      ...result,
      finalUrl: toPublic(result.finalUrl),
      links: result.links.map((link) => ({ ...link, url: toPublic(link.url) })),
    };
  });

  app = await startApp();
  session = await app.register();
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await app.close();
});

test("edits become classified signals, and noise never does", async () => {
  const { organizationId } = session;
  const { id } = await prisma.competitor.create({
    data: { organizationId, domain: "rival.example", name: "Rival" },
  });
  const target = { id, organizationId, domain: "rival.example" };
  const scan = async () =>
    (await websiteService.scanCompetitor(target)).map((page) => page.outcome).join(" ");
  const signalCount = () => prisma.signal.count({ where: { competitorId: id } });

  assert.equal(await scan(), "baseline baseline baseline");
  for (let i = 0; i < 3; i++) assert.equal(await scan(), "unchanged unchanged unchanged");
  assert.equal(await signalCount(), 0, "noise alone raised a signal");

  site.headline = "The platform enterprises trust";
  site.price = "$79";
  site.extraPlan = "<h3>Enterprise</h3><p>Contact sales</p>";
  site.posts.unshift("Announcing our Series B");
  assert.equal(await scan(), "changed changed changed");
  assert.equal(await scan(), "unchanged unchanged unchanged");

  const { body } = await app.request("GET", `/signals/website?competitorId=${id}`, session);
  const byPage = Object.fromEntries(
    body.data.map((change: { pageType: string }) => [change.pageType, change])
  );
  assert.equal(body.data.length, 3);
  assert.equal(byPage.homepage.changes[0].kind, "headline_rewritten");
  assert.equal(
    byPage.pricing.summary,
    "Orbit price changed from $49 to $79; New plan: Enterprise (Contact sales)"
  );
  assert.equal(byPage.pricing.severity, "high");
  assert.deepEqual(byPage.pricing.before.plans, [{ name: "Orbit", price: "$49" }]);
  assert.equal(byPage.pricing.sourceUrl, "https://rival.example/plans");
  assert.equal(byPage.blog.summary, 'New blog post: "Announcing our Series B"');

  const shown = JSON.stringify(body.data.map((c: { diffLines: unknown }) => c.diffLines));
  const changed = body.data.flatMap((c: { diffLines: { type: string; text: string }[] }) =>
    c.diffLines.filter((line) => line.type === "added" || line.type === "removed")
  );
  assert.ok(shown.includes("$79"));
  for (const { text } of changed) assert.doesNotMatch(text, /says|ago|cookies|Ad number|©/);
});
