import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import type { Prisma } from "@prisma/client";
import { signalConfig } from "../src/config/signals";
import { PublicSource, SourceError } from "../src/infrastructure/http/public-source";
import { runCompanyScan } from "../src/infrastructure/jobs/company-scan.job";
import { runSocialScan } from "../src/infrastructure/jobs/social-scan.job";
import * as pageFetcher from "../src/infrastructure/scraper/page-fetcher";
import {
  classifyNewsTitle,
  isLikelyAbout,
  isSameStory,
} from "../src/modules/signal-monitor/company/company.classifier";
import { findNarrativeShift } from "../src/modules/signal-monitor/social/social.narrative";
import { prisma } from "../src/shared/database";
import { parseProfile } from "../src/shared/utils/profiles";
import { fakePage, startApp, type Session } from "./helpers";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let target: { id: string; organizationId: string; domain: string };
let pages: Record<string, Partial<pageFetcher.FetchedPage>>;
let answers: Record<string, unknown>;
let calls: { path: string; params: Record<string, string> }[];

before(async () => {
  mock.method(pageFetcher, "fetchPage", async (url: string): Promise<pageFetcher.PageResult> => {
    const page = pages[url];
    return page ? fakePage(url, page) : { ok: false, url, reason: "not_found", detail: "test" };
  });
  mock.method(
    PublicSource.prototype,
    "getJson",
    async (path: string, params: Record<string, string> = {}) => {
      calls.push({ path, params });
      const answer = answers[path];
      if (answer instanceof Error) throw answer;
      if (answer === undefined) throw new SourceError("Test", "not_found", "nothing here");
      return answer;
    }
  );
  app = await startApp();
});
beforeEach(async () => {
  session = await app.register();
  const { organizationId } = session;
  const competitor = await prisma.competitor.create({
    data: {
      organizationId,
      domain: "rival.example",
      name: "Rivalco",
      profiles: {
        linkedin: "https://www.linkedin.com/company/rivalco",
        x: "https://x.com/rivalco",
        bluesky: "https://bsky.app/profile/rival.example",
      },
    },
  });
  target = { id: competitor.id, organizationId, domain: "rival.example" };
  pages = { "https://rival.example/": {} };
  answers = {};
  calls = [];
});
after(() => app.close());

async function log(jobName: string, details: Prisma.InputJsonObject) {
  const { id: competitorId, organizationId } = target;
  await prisma.scanRun.create({
    data: { competitorId, organizationId, jobName, status: "SUCCESS", details },
  });
}
async function socialScan() {
  const details = await runSocialScan(target);
  await log("social-scan", details);
  return details;
}
async function companyScan() {
  const details = await runCompanyScan(target);
  await log("company-scan", details);
  return details;
}
const signals = () =>
  prisma.signal.findMany({
    where: { competitorId: target.id },
    orderBy: [{ createdAt: "asc" }, { summary: "asc" }],
  });

const FEED = "/xrpc/app.bsky.feed.getAuthorFeed";
const post = (id: string, text: string, days: number, reason?: string) => ({
  ...(reason ? { reason: { $type: reason } } : {}),
  post: {
    uri: `at://did:plc:x/app.bsky.feed.post/${id}`,
    author: { handle: "rival.example" },
    record: { text, createdAt: daysAgo(days).toISOString() },
    likeCount: 3,
  },
});

test("social profiles are recognised, other pages of those sites aren't", () => {
  assert.equal(parseProfile("x", "https://twitter.com/@Rival"), "https://x.com/Rival");
  assert.equal(parseProfile("x", "https://x.com/intent/tweet?text=hi"), null);
  assert.equal(parseProfile("x", "https://x.com/share"), null);
  assert.equal(
    parseProfile("linkedin", "https://uk.linkedin.com/company/rival/jobs"),
    "https://www.linkedin.com/company/rival"
  );
  assert.equal(parseProfile("linkedin", "https://www.linkedin.com/in/someone"), null);
});

test("Bluesky posts are followed, and only later ones are news", async () => {
  answers[FEED] = {
    feed: [
      post("1", "Hello", 5),
      post("2", "Someone else's", 6, "app.bsky.feed.defs#reasonRepost"),
      post("3", "", 7),
    ],
  };
  const first = await socialScan();
  assert.equal(first.added, 1);
  assert.deepEqual(first.sources, {
    linkedin: "not_allowed",
    x: "needs_key",
    bluesky: "read",
  });
  assert.equal((await signals()).length, 0);

  answers[FEED] = {
    feed: [post("5", "We launched", 0), post("4", "Soon", 1), post("1", "Hello", 5)],
  };
  await socialScan();
  await socialScan();
  const [signal, ...others] = await signals();
  assert.equal(others.length, 0);
  assert.equal(signal!.summary, '2 new posts on Bluesky: "We launched"');

  const { body } = await app.request("GET", "/signals/social", { token: session.token });
  assert.equal(body.data.total, 3);
  assert.equal(body.data.items[0].url, "https://bsky.app/profile/rival.example/post/5");
  const summary = await app.request("GET", "/signals/social/summary", { token: session.token });
  assert.deepEqual(
    summary.body.data.accounts.map((a: { status: string }) => a.status),
    ["not_allowed", "needs_key", "read"]
  );
});

test("X is only asked for what's new, and the account is looked up once", async () => {
  answers[FEED] = { feed: [] };
  answers["/2/users/by/username/rivalco"] = { data: { id: "77" } };
  answers["/2/users/77/tweets"] = {
    data: [{ id: "900", text: "Hi", created_at: daysAgo(1).toISOString() }],
  };
  signalConfig.x.enabled = true;
  try {
    await socialScan();
    answers["/2/users/77/tweets"] = {};
    await socialScan();
  } finally {
    signalConfig.x.enabled = false;
  }
  const paid = calls.filter(({ path }) => path.startsWith("/2/"));
  assert.deepEqual(
    paid.map(({ path }) => path),
    ["/2/users/by/username/rivalco", "/2/users/77/tweets", "/2/users/77/tweets"]
  );
  assert.equal(paid[1]!.params.since_id, undefined);
  assert.equal(paid[2]!.params.since_id, "900");
});

test("a narrative shift needs several messages, before and after", () => {
  const say = (text: string, days: number, weight = 1) => ({
    text,
    url: null,
    at: daysAgo(days),
    weight,
  });
  const before = [say("For startups", 90, 3), say("Tips for founders", 60), say("Hiring", 50)];
  const after = [
    say("The platform enterprises trust", 2, 3),
    say("Enterprise is here", 3),
    say("A new office", 9),
  ];
  const shift = findNarrativeShift([...before, ...after]);
  assert.equal(shift?.theme, "enterprise");
  assert.equal(shift?.before, 0);
  assert.ok(shift!.after > 0.7);
  assert.equal(findNarrativeShift([...before, after[0]!, after[2]!]), null);
  assert.equal(findNarrativeShift(after), null);
  // Talking about it as much as ever
  assert.equal(
    findNarrativeShift([...after.map((m) => ({ ...m, at: daysAgo(50) })), ...after]),
    null
  );
});

test("a shift is reported once, from posts, blog and homepage together", async () => {
  const { id: competitorId, organizationId } = target;
  const website = { competitorId, organizationId, signalType: "WEBSITE", severity: "LOW" } as const;
  await prisma.websiteSnapshot.create({
    data: {
      competitorId,
      organizationId,
      pageType: "homepage",
      url: "https://rival.example/",
      contentHash: "a",
      rawContent: "",
      structure: { headline: "Analytics for startups" },
      scannedAt: daysAgo(80),
    },
  });
  await prisma.signal.createMany({
    data: [
      {
        ...website,
        summary: "a",
        detectedAt: daysAgo(60),
        evidence: {
          changes: [
            { kind: "post_published", title: "For founders", url: "https://rival.example/b/1" },
          ],
        },
      },
      {
        ...website,
        summary: "b",
        detectedAt: daysAgo(3),
        sourceUrl: "https://rival.example/",
        evidence: {
          changes: [{ kind: "headline_rewritten", from: "x", to: "Built for the enterprise" }],
        },
      },
    ],
  });
  answers[FEED] = { feed: [post("1", "Enterprise plan, now live", 1)] };
  await socialScan();
  assert.equal((await signals()).length, 2);
  await socialScan();
  await socialScan();
  const shifts = (await signals()).filter(({ signalType }) => signalType === "SOCIAL");
  assert.equal(shifts.length, 1);
  assert.equal(
    shifts[0]!.summary,
    "Messaging has shifted towards enterprise: 100% of what they say in public, up from 0%"
  );
  const { body } = await app.request("GET", "/signals/social/summary", { token: session.token });
  assert.equal(body.data.shifts[0].theme, "enterprise");
});

test("headlines are sorted into funding, leadership and press", () => {
  const cases = {
    "Rivalco raises $40M Series B": "funding",
    "Rivalco secures €12 million to expand in Europe": "funding",
    "BigCorp to acquire Rivalco": "funding",
    "Rivalco appoints Jane Doe as Chief Revenue Officer": "exec_change",
    "Rivalco CEO steps down after ten years": "exec_change",
    "Meet Rivalco's new CTO": "exec_change",
    "Rivalco launches dark mode": "press",
    "Rivalco names its ten favourite dashboards": "press",
    "Rivalco raises the bar for analytics": "press",
  };
  for (const [title, type] of Object.entries(cases)) {
    assert.equal(classifyNewsTitle(title), type, title);
  }
  assert.ok(isLikelyAbout("Linear raises $80M", "Linear"));
  assert.ok(!isLikelyAbout("A linear approach to AI tools", "Linear"));
  assert.ok(!isLikelyAbout("Linear gardens of Rome", "Linear"));
  assert.ok(
    isSameStory("Rivalco names Jane Doe CEO", "Jane Doe joins Rivalco as chief", "Rivalco")
  );
  assert.ok(!isSameStory("Rivalco names Jane Doe CEO", "Rivalco appoints Sam Roe CTO", "Rivalco"));
});

const NEWS = "/api/v2/doc/doc";
const article = (n: number, title: string) => ({
  url: `https://news${n}.example/story`,
  title,
  seendate: "20261220T100000Z",
  domain: `news${n}.example`,
});

test("one event covered by many outlets becomes one signal", async () => {
  const newsroom = "https://rival.example/newsroom";
  const link = (slug: string, text: string) => ({ url: `${newsroom}/${slug}`, text });
  pages["https://rival.example/"] = { links: [{ url: newsroom, text: "Newsroom" }] };
  pages[newsroom] = { links: [link("old-award", "Rivalco wins an old award")] };
  answers[NEWS] = { articles: [article(1, "Rivalco raises $5M seed round")] };
  const first = await companyScan();
  assert.equal(first.added, 2);
  assert.equal((await signals()).length, 0);

  pages[newsroom] = {
    links: [
      link("jane-doe", "Rivalco appoints Jane Doe as Chief Executive Officer"),
      link("old-award", "Rivalco wins an old award"),
    ],
  };
  answers[NEWS] = {
    articles: [
      article(2, "Jane Doe named CEO of Rivalco"),
      article(3, "Rivalco 's new CEO is Jane Doe"),
      article(4, "A dozen gardens to visit"),
      article(1, "Rivalco raises $5M seed round"),
    ],
  };
  await companyScan();
  const found = await signals();
  assert.deepEqual(
    found.map(({ summary, severity }) => [severity, summary]),
    [["HIGH", "Leadership change: Rivalco appoints Jane Doe as Chief Executive Officer"]]
  );

  const { body } = await app.request("GET", "/signals/company/summary", { token: session.token });
  assert.equal(body.data.execChanges.length, 1);
  assert.equal(body.data.execChanges[0].source, "newsroom");
  assert.equal(body.data.funding.length, 1);
  const list = await app.request("GET", "/signals/company?type=press", { token: session.token });
  assert.equal(list.body.data.total, 1);
  const stranger = await app.register();
  const hidden = await app.request("GET", "/signals/company", { token: stranger.token });
  assert.equal(hidden.body.data.total, 0);
});

test("a news service that refuses doesn't fail the scan", async () => {
  answers[NEWS] = new SourceError("GDELT", "rate_limited", "HTTP 429");
  const result = await companyScan();
  assert.equal(result.outcome, "read");
  assert.equal(result.sources.gdelt, "failed");
});
