import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { runReviewScan } from "../src/infrastructure/jobs/review-scan.job";
import * as pageFetcher from "../src/infrastructure/scraper/page-fetcher";
import * as robots from "../src/infrastructure/scraper/robots";
import { PublicSource } from "../src/infrastructure/http/public-source";
import { signalConfig } from "../src/config/signals";
import { parseReviews } from "../src/modules/signal-monitor/reviews/review.scraper";
import {
  countThemes,
  findShift,
  readByKeywords,
} from "../src/modules/signal-monitor/reviews/review.sentiment";
import { prisma } from "../src/shared/database";
import { findProfiles, parseProfile } from "../src/shared/utils/profiles";
import { fakePage, startApp, type Session } from "./helpers";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const G2 = "https://www.g2.com/products/rival/reviews";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let target: { id: string; organizationId: string; domain: string };
let page: Partial<pageFetcher.FetchedPage> | pageFetcher.PageFailureReason;
let visits: { url: string; options: unknown }[];
let isAllowed: boolean;

const review = (id: string, days: number, rating: number, body = "Fine.") => ({
  "@type": "Review",
  "@id": id,
  datePublished: daysAgo(days).toISOString(),
  reviewRating: { ratingValue: String(rating) },
  author: { name: "Jane Doe" },
  reviewBody: body,
});

before(async () => {
  mock.method(pageFetcher, "fetchPage", async (url: string, options: unknown) => {
    visits.push({ url, options });
    return typeof page === "string"
      ? { ok: false, url, reason: page, detail: "test" }
      : fakePage(url, page);
  });
  mock.method(robots, "isAllowedByRobots", async () => isAllowed);
  app = await startApp();
});
beforeEach(async () => {
  await prisma.scanRun.deleteMany({ where: { jobName: "review-scan" } });
  session = await app.register();
  const { organizationId } = session;
  const competitor = await prisma.competitor.create({
    data: { organizationId, domain: "rival.example", name: "Rival", profiles: { g2: G2 } },
  });
  target = { id: competitor.id, organizationId, domain: "rival.example" };
  visits = [];
  isAllowed = true;
  page = { structuredData: [] };
});
after(() => app.close());

async function scan() {
  const details = await runReviewScan(target);
  await prisma.scanRun.create({
    data: {
      competitorId: target.id,
      organizationId: target.organizationId,
      jobName: "review-scan",
      status: "SUCCESS",
      details,
    },
  });
  return details;
}

test("robots.txt: the most specific rule wins, and our own group comes first", () => {
  const rules = robots.parseRobots(
    "User-agent: *\nDisallow: /search\nAllow: /search/about # yes\nDisallow: /*.json$\n\nUser-agent: badbot\nDisallow: /"
  );
  assert.equal(robots.isPathAllowed(rules, "/products/x/reviews"), true);
  assert.equal(robots.isPathAllowed(rules, "/search?q=1"), false);
  assert.equal(robots.isPathAllowed(rules, "/search/about"), true);
  assert.equal(robots.isPathAllowed(rules, "/a/b.json"), false);
  const ours = robots.parseRobots(
    "User-agent: *\nDisallow:\n\nUser-agent: other\nUser-agent: ScoutVeil\nDisallow: /"
  );
  assert.equal(robots.isPathAllowed(ours, "/x"), false);
});

test("profiles are found in homepage links and put in one form", () => {
  const link = (url: string) => ({ text: "", url });
  assert.deepEqual(
    findProfiles([
      link("https://www.g2.com/products/other/reviews"),
      link("https://www.g2.com/products/rival/reviews?utm_source=x"),
      link("https://g2.com/products/rival/pricing"),
      link("https://www.capterra.com/p/123/Rival/"),
      link("https://notg2.com/products/rival"),
    ]),
    { g2: G2, capterra: "https://www.capterra.com/p/123/Rival/reviews/" }
  );
  assert.equal(parseProfile("g2", "g2.com/products/rival"), G2);
  assert.equal(parseProfile("g2", "https://evil.example/products/rival"), null);
});

test("reviews are read from structured data, without their author", () => {
  const [first, second, ...rest] = parseReviews(
    [
      {
        "@graph": [
          {
            "@type": "Product",
            review: [
              review("#r1", 3, 4.5, "Good"),
              { "@type": "Review", ratingValue: "8", bestRating: "10", reviewBody: "Ok" },
              { "@type": "Review", url: "javascript:alert(1)" },
            ],
          },
        ],
      },
    ],
    G2
  );
  assert.equal(first!.rating, 4.5);
  assert.equal(second!.rating, 4);
  assert.equal(rest.length, 0);
  assert.ok(!JSON.stringify(first).includes("Jane"));
});

test("keywords find what a review complains about and praises", () => {
  const read = (content: string, rating: number | null = null) =>
    readByKeywords({ title: null, content, rating });

  const mixed = read("Great dashboards and easy to use, but the price is too expensive.", 3);
  assert.deepEqual(mixed.themes.complaints, ["Pricing"]);
  assert.ok(mixed.themes.praise.includes("Ease of use"));
  assert.ok(Math.abs(mixed.sentiment!) < 0.3);

  assert.ok(read("Support is not helpful.").sentiment! < 0);
  assert.ok(read("Everything is excellent.", 5).sentiment! > 0.9);
  assert.equal(read("We use it at work.").sentiment, null);
  const parts = read(
    "What do you like best about Rival? The integrations. What do you dislike about Rival? The reports."
  );
  assert.deepEqual(parts.themes, { complaints: ["Reporting"], praise: ["Integrations"] });
});

test("a shift needs enough reviews on both sides", () => {
  const make = (count: number, days: number, sentimentScore: number) =>
    Array.from({ length: count }, () => ({
      sentimentScore,
      reviewedAt: daysAgo(days),
      themes: { complaints: ["Pricing"], praise: [] },
    }));
  assert.equal(findShift([...make(3, 5, -0.5), ...make(9, 60, 0.6)]), null);
  assert.equal(findShift([...make(5, 5, 0.5), ...make(9, 60, 0.6)]), null);
  assert.equal(findShift([...make(5, 5, -0.2), ...make(9, 60, 0.6)])?.direction, "drop");
  assert.equal(findShift([...make(5, 5, 0.8), ...make(9, 60, 0.1)])?.direction, "rise");
  assert.deepEqual(countThemes(make(3, 5, 0), "complaints"), [{ theme: "Pricing", count: 3 }]);
  assert.deepEqual(countThemes(make(1, 5, 0), "complaints"), []);
});

test("the first read is silent, and a later drop becomes one signal", async () => {
  const old = Array.from({ length: 7 }, (_, i) => review(`#old${i}`, 40 + i, 5, "Great."));
  page = { structuredData: old };
  assert.equal((await scan()).added, 7);
  assert.equal(await prisma.signal.count({ where: { competitorId: target.id } }), 0);

  const bad = Array.from({ length: 4 }, (_, i) =>
    review(`#new${i}`, 1 + i, 1, "The price is too expensive.")
  );
  page = { structuredData: [...bad, ...old] };
  assert.equal((await scan()).added, 4);
  const [signal, ...others] = await prisma.signal.findMany({ where: { competitorId: target.id } });
  assert.equal(others.length, 0);
  assert.equal(signal!.signalType, "REVIEW");
  assert.match(signal!.summary, /^Reviews turned worse: 100% positive to 0%.*pricing/);

  page = { structuredData: [review("#newest", 0, 1, "Too expensive."), ...bad, ...old] };
  await scan();
  assert.equal(await prisma.signal.count({ where: { competitorId: target.id } }), 1);

  // One plain visit each time
  assert.deepEqual(visits[0], { url: G2, options: { once: true, structuredData: true } });

  const { body } = await app.request("GET", "/signals/reviews/summary", { token: session.token });
  const [summary] = body.data;
  assert.equal(summary.total, 12);
  assert.equal(summary.sentiment, -1);
  assert.equal(summary.complaints[0].theme, "Pricing");
  assert.equal(summary.trend.length, 12);
  assert.deepEqual(
    summary.sources.map((s: { status: string }) => s.status),
    ["read", "no_profile", "needs_key"]
  );
  const list = await app.request("GET", "/signals/reviews?tone=negative&limit=2", {
    token: session.token,
  });
  assert.equal(list.body.data.total, 5);
  assert.equal(list.body.data.items.length, 2);

  const stranger = await app.register();
  const hidden = await app.request("GET", "/signals/reviews", { token: stranger.token });
  assert.equal(hidden.body.data.total, 0);
});

test("a site that says no is left alone, for every competitor", async () => {
  page = "blocked";
  const first = await scan();
  assert.equal(first.outcome, "unavailable");
  assert.equal(first.sources.g2, "blocked");
  assert.equal((await scan()).sources.g2, "resting");
  assert.equal(visits.length, 1);
});

test("a page robots.txt closes is never opened", async () => {
  isAllowed = false;
  assert.equal((await scan()).sources.g2, "not_allowed");
  assert.equal(visits.length, 0);
});

test("a page without reviews isn't taken for an empty one", async () => {
  await assert.rejects(runReviewScan(target), /No review site could be read/);
});

test("Trustpilot is read through its API, and removed reviews go", async () => {
  await prisma.competitor.update({ where: { id: target.id }, data: { profiles: {} } });
  let shown = [1, 2, 3];
  const calls: string[] = [];
  const api = mock.method(PublicSource.prototype, "getJson", async (path: string) => {
    calls.push(path);
    if (path === "/v1/business-units") return { id: "unit1" };
    return {
      reviews: shown.map((n) => ({
        id: `r${n}`,
        stars: 4,
        title: "Nice",
        text: "Good support.",
        createdAt: daysAgo(n).toISOString(),
        consumer: { displayName: "Jane Doe" },
      })),
    };
  });
  signalConfig.trustpilot.enabled = true;
  try {
    assert.equal((await scan()).sources.trustpilot, "read");
    assert.deepEqual(calls, ["/v1/business-units", "/v1/business-units/unit1/reviews/latest"]);
    shown = [1, 3];
    await scan();
    const left = await prisma.review.findMany({ where: { competitorId: target.id } });
    assert.deepEqual(left.map(({ externalId }) => externalId).sort(), ["r1", "r3"]);
    assert.ok(!JSON.stringify(left).includes("Jane"));
  } finally {
    signalConfig.trustpilot.enabled = false;
    api.mock.restore();
  }
});

test("a user can correct a competitor's profiles", async () => {
  const update = (profiles: unknown) =>
    app.request("PATCH", `/competitors/${target.id}`, { token: session.token, body: { profiles } });
  const saved = await update({ capterra: "capterra.com/p/9/Rival", g2: "" });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.data.profiles, {
    g2: null,
    capterra: "https://www.capterra.com/p/9/Rival/reviews/",
  });
  assert.equal((await update({ g2: "https://example.com" })).status, 422);
});
