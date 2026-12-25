import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Prisma, Signal } from "@prisma/client";
import { runThreatScoreJob } from "../src/infrastructure/jobs/threat-score.job";
import { computeThreatScore } from "../src/modules/ai-interpretation/threat-score/threatscore.calculator";
import { prisma } from "../src/shared/database";
import { seedDemoOrganization } from "../src/shared/database/seed";
import { startApp } from "./helpers";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
const TRACKED_SINCE = daysAgo(120);

let app: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  app = await startApp();
});
after(async () => {
  await prisma.organization.deleteMany({ where: { id: "seed_demo_org" } });
  await app.close();
});

let nextId = 0;
const signal = (
  signalType: Signal["signalType"],
  days: number,
  evidence: Prisma.JsonObject = {},
  severity: Signal["severity"] = "MEDIUM"
) => ({
  id: String(nextId++),
  signalType,
  severity,
  summary: `${signalType} signal`,
  evidence,
  detectedAt: daysAgo(days),
  sourceUrl: null,
});
const pricing = (days: number) =>
  signal("WEBSITE", days, { pageType: "pricing", changes: [{ kind: "price_changed" }] }, "HIGH");
const post = (days: number) =>
  signal("WEBSITE", days, { pageType: "blog", changes: [{ kind: "post_published" }] }, "LOW");
const score = (signals: ReturnType<typeof signal>[]) => computeThreatScore(signals, TRACKED_SINCE);

test("a pricing edit counts for more than a blog post, or several", () => {
  assert.ok(score([pricing(2)]).score > score([post(2)]).score * 4);
  assert.ok(score([pricing(2)]).score > score([post(1), post(2), post(3), post(4)]).score);
});

test("the same signal counts for less as it gets older, and then not at all", () => {
  const byAge = [1, 10, 30].map((days) => score([pricing(days)]).score);
  assert.ok(byAge[0]! > byAge[1]! && byAge[1]! > byAge[2]!);
  assert.equal(score([pricing(50)]).score, 0);
});

test("many small signals of one kind don't add up to a big threat", () => {
  const jobs = Array.from({ length: 60 }, () => signal("JOB_POSTING", 1, {}, "LOW"));
  assert.equal(score(jobs).level, "LOW");
});

test("a faster pace than usual raises the score", () => {
  const burst = [pricing(1), pricing(3)];
  const steady = [...burst, ...[20, 30, 40, 50, 60, 70, 80].map((d) => pricing(d))];
  assert.ok(score(burst).velocity! > 3);
  assert.ok(score(steady).velocity! < 2);
  const isNew = computeThreatScore(burst, daysAgo(10));
  assert.equal(isNew.velocity, null);
});

test("a score explains itself", () => {
  const result = score([pricing(1), post(2)]);
  assert.equal(result.category, "pricing");
  assert.equal(result.contributions.signals[0]!.summary, "WEBSITE signal");
  const shares = result.contributions.categories.reduce((sum, { share }) => sum + share, 0);
  assert.ok(Math.abs(shares - 100) <= 2);
  assert.match(result.reasoning, /^Driven by pricing\./);
  assert.match(score([]).reasoning, /Nothing noteworthy/);
  assert.equal(score([]).level, "LOW");
});

test("in the demo data, only the very active competitor scores High", async () => {
  const log = console.log;
  console.log = () => undefined;
  await seedDemoOrganization().finally(() => (console.log = log));
  const scores = await prisma.threatScore.findMany({
    where: { organizationId: "seed_demo_org" },
    orderBy: { computedAt: "desc" },
    distinct: ["competitorId"],
    include: { competitor: true },
  });
  const levels = Object.fromEntries(scores.map((s) => [s.competitor.name, s.level]));
  assert.deepEqual(levels, { Rivalco: "HIGH", Beaconly: "MEDIUM", Quietstack: "LOW" });
});

test("scores are stored with their signals and only shown to their owner", async () => {
  const session = await app.register();
  const owner = { organizationId: session.organizationId };
  const competitor = await prisma.competitor.create({
    data: { ...owner, domain: "rival.example", name: "Rival" },
  });
  await prisma.signal.create({ data: { ...pricing(1), ...owner, competitorId: competitor.id } });
  await runThreatScoreJob({ data: { competitorId: competitor.id } });
  await runThreatScoreJob({ data: {} });

  const { body } = await app.request("GET", "/ai/threat-scores", { token: session.token });
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].contributions.signals[0].share, 100);
  assert.equal(body.data[0].history.length, 1);
  const list = await app.request("GET", "/competitors", { token: session.token });
  assert.equal(list.body.data[0].threat.score, body.data[0].score);

  const stranger = await app.register();
  const hidden = await app.request("GET", `/ai/threat-scores?competitorId=${competitor.id}`, {
    token: stranger.token,
  });
  assert.deepEqual(hidden.body.data, []);
  await runThreatScoreJob({ data: { competitorId: "gone" } });
});
