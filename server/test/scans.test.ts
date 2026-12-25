import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import type { Signal } from "@prisma/client";
import type { Worker } from "bullmq";
import { alertRaised } from "../src/infrastructure/events/alert.events";
import { registerEventSubscribers } from "../src/infrastructure/events/subscribers";
import { runSchedulerSweep } from "../src/infrastructure/jobs/scan-scheduler.job";
import { PublicSource, SourceError } from "../src/infrastructure/http/public-source";
import { scanQueues } from "../src/infrastructure/queues";
import { closeQueues } from "../src/infrastructure/queues/connection";
import { enqueueScan } from "../src/infrastructure/queues/scan-dispatcher";
import { getWebsiteScanQueue } from "../src/infrastructure/queues/website-scan.queue";
import { startScanWorkers } from "../src/infrastructure/queues/workers";
import * as pageFetcher from "../src/infrastructure/scraper/page-fetcher";
import { prisma } from "../src/shared/database";
import { fakePage, startApp, waitFor, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let workers: Worker[];

/** What the fake web serves, by URL. A string is page text. */
let pages: Record<string, string | pageFetcher.PageFailureReason>;
const FAILURES = new Set(["dns", "timeout", "blocked", "not_found"]);

before(async () => {
  mock.method(pageFetcher, "fetchPage", async (url: string): Promise<pageFetcher.PageResult> => {
    const page = pages[url] ?? "not_found";
    return FAILURES.has(page)
      ? { ok: false, url, reason: page as pageFetcher.PageFailureReason, detail: "test" }
      : fakePage(url, { text: page });
  });
  // The other kinds of scan run too, and find nothing
  mock.method(PublicSource.prototype, "getText", async () => {
    throw new SourceError("Test", "not_found", "nothing here");
  });
  app = await startApp();
  registerEventSubscribers();
  workers = startScanWorkers();
});
beforeEach(async () => {
  pages = {};
  session = await app.register();
});
after(async () => {
  await Promise.all(workers.map((worker) => worker.close()));
  const queues = new Set(Object.values(scanQueues).map((getQueue) => getQueue()));
  for (const queue of queues) await queue.obliterate({ force: true });
  await closeQueues();
  await app.close();
});

async function createCompetitor(domain = "rival.example", status: "ACTIVE" | "PAUSED" = "ACTIVE") {
  const { organizationId } = session;
  const { id } = await prisma.competitor.create({
    data: { organizationId, domain, name: domain, status },
  });
  return { competitorId: id, organizationId };
}

/** Website scans stand in for every kind: they all go through the same queue
 *  and scheduler code. */
const runsFor = (competitorId: string) =>
  prisma.scanRun.findMany({
    where: { competitorId, jobName: "website-scan" },
    orderBy: { startedAt: "asc" },
  });

const waitForClosedRun = (competitorId: string, count = 1) =>
  waitFor(async () => {
    const runs = await runsFor(competitorId);
    const closed = runs.filter((run) => run.status === "SUCCESS" || run.status === "FAILED");
    return closed.length >= count && closed.at(-1);
  });

test("adding a competitor scans it right away, and later changes become signals", async () => {
  pages = {
    "https://rival.example/": "Welcome",
    "https://rival.example/pricing": "Pro\n$29 / month",
  };
  const created = await app.request("POST", "/competitors", {
    ...session,
    body: { domain: "rival.example" },
  });
  const competitorId = created.body.data.id;
  await waitForClosedRun(competitorId);

  const baseline = await app.request("GET", `/competitors/${competitorId}`, session);
  assert.equal(baseline.body.data.lastScan.status, "success");
  assert.equal(baseline.body.data.lastChangeAt, null);

  const alerts: Signal[] = [];
  const unsubscribe = alertRaised.on(({ signal }) => void alerts.push(signal));
  pages["https://rival.example/pricing"] = "Pro\n$39 / month";
  await enqueueScan({
    competitorId,
    organizationId: session.organizationId,
    scanType: "website-scan",
  });
  await waitForClosedRun(competitorId, 2);
  unsubscribe();

  const { body } = await app.request("GET", "/signals/website", session);
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].pageType, "pricing");
  assert.equal(body.data[0].summary, "Pro price changed from $29 to $39");
  assert.deepEqual(
    body.data[0].diffLines.map((line: { type: string }) => line.type),
    ["context", "removed", "added"]
  );
  assert.equal(alerts.length, 1);
});

test("the same scan is never queued twice at once", async () => {
  const target = await createCompetitor();
  pages = { "https://rival.example/": "Hi" };
  const results = await Promise.all(
    [1, 2, 3, 4].map(() => enqueueScan({ ...target, scanType: "website-scan" }))
  );
  assert.equal(results.filter(Boolean).length, 1);
  await waitForClosedRun(target.competitorId);
});

test("a hopeless scan fails once, a transient one waits for a retry", async () => {
  const dead = await createCompetitor("dead.example");
  const slow = await createCompetitor("slow.example");
  for (const host of ["dead.example", "www.dead.example"]) pages[`https://${host}/`] = "dns";
  pages["https://slow.example/"] = "timeout";
  await enqueueScan({ ...dead, scanType: "website-scan" });
  await enqueueScan({ ...slow, scanType: "website-scan" });

  const failed = await waitForClosedRun(dead.competitorId);
  assert.equal(failed.status, "FAILED");
  assert.equal(failed.attempts, 1);

  const waiting = await waitFor(async () => {
    const [run] = await runsFor(slow.competitorId);
    return run?.status === "PENDING" && run.attempts === 1 && run;
  });
  assert.match(waiting.errorMessage ?? "", /homepage: timeout/);
  const job = await getWebsiteScanQueue().getJob(waiting.id);
  assert.equal(await waitFor(async () => (await job?.getState()) === "delayed"), true);
});

test("a competitor removed or paused while waiting is not scanned", async () => {
  const target = await createCompetitor("paused.example", "PAUSED");
  await enqueueScan({ ...target, scanType: "website-scan" });
  await waitFor(async () => (await runsFor(target.competitorId)).length === 0);
});

test("a sweep queues what's due, skips what isn't, and closes stuck scans", async () => {
  const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
  const never = await createCompetitor("never.example");
  const recent = await createCompetitor("recent.example");
  const old = await createCompetitor("old.example");
  const paused = await createCompetitor("idle.example", "PAUSED");
  const stuck = await createCompetitor("stuck.example");
  const unqueued = await createCompetitor("unqueued.example");

  const jobName = "website-scan";
  await prisma.scanRun.createMany({
    data: [
      { ...recent, jobName, status: "SUCCESS", startedAt: hoursAgo(2), attempts: 1 },
      { ...old, jobName, status: "SUCCESS", startedAt: hoursAgo(25), attempts: 1 },
      { ...stuck, jobName, status: "RUNNING", startedAt: hoursAgo(1), attempts: 1 },
      { ...unqueued, jobName, status: "FAILED", startedAt: hoursAgo(1), attempts: 0 },
    ],
  });
  await runSchedulerSweep();

  const counts = await Promise.all(
    [never, recent, old, paused, stuck, unqueued].map(
      async ({ competitorId }) => (await runsFor(competitorId)).length
    )
  );
  assert.deepEqual(counts, [1, 1, 2, 0, 1, 2]);
  const [closed] = await runsFor(stuck.competitorId);
  assert.equal(closed?.status, "FAILED");
  assert.match(closed?.errorMessage ?? "", /worker stopped responding/);
});
