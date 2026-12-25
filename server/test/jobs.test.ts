import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { PublicSource, SourceError } from "../src/infrastructure/http/public-source";
import { runJobPostingScan } from "../src/infrastructure/jobs/job-posting-scan.job";
import { ScanError } from "../src/infrastructure/jobs/scan-error";
import * as pageFetcher from "../src/infrastructure/scraper/page-fetcher";
import { findBoard } from "../src/modules/signal-monitor/jobs/job.boards";
import { readCareersPage } from "../src/modules/signal-monitor/jobs/job.scraper";
import { buildDepartmentMix, findSurges } from "../src/modules/signal-monitor/jobs/job.trends";
import { prisma } from "../src/shared/database";
import { fakePage, startApp, type Session } from "./helpers";

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let target: { id: string; organizationId: string; domain: string };

/** What the fake web and the fake job board serve. */
let pages: Record<string, Partial<pageFetcher.FetchedPage>>;
let board: { id: number; title: string; first_published?: string }[] | SourceError;

before(async () => {
  mock.method(pageFetcher, "fetchPage", async (url: string): Promise<pageFetcher.PageResult> => {
    const page = pages[url];
    return page ? fakePage(url, page) : { ok: false, url, reason: "not_found", detail: "test" };
  });
  mock.method(PublicSource.prototype, "getJson", async function (path: string) {
    assert.equal(path, "/v1/boards/rival/jobs");
    if (board instanceof SourceError) throw board;
    return {
      jobs: board.map((job) => ({
        location: { name: "London" },
        absolute_url: `https://job-boards.greenhouse.io/rival/jobs/${job.id}`,
        ...job,
      })),
    };
  });
  app = await startApp();
});
beforeEach(async () => {
  session = await app.register();
  const { organizationId } = session;
  const competitor = await prisma.competitor.create({
    data: { organizationId, domain: "rival.example", name: "Rival" },
  });
  target = { id: competitor.id, organizationId, domain: "rival.example" };
  board = [];
  pages = {
    "https://rival.example/": {
      links: [{ text: "Careers", url: "https://rival.example/careers" }],
    },
    "https://rival.example/careers": {
      embeds: ["https://boards.greenhouse.io/embed/job_board/js?for=rival"],
    },
  };
});
after(() => app.close());

/** Runs a scan and logs it the way the scan runner does. */
async function scan() {
  const details = await runJobPostingScan(target);
  await prisma.scanRun.create({
    data: {
      competitorId: target.id,
      organizationId: target.organizationId,
      jobName: "job-posting-scan",
      status: "SUCCESS",
      details,
    },
  });
  return details;
}
const summaries = async () =>
  (
    await prisma.signal.findMany({
      where: { competitorId: target.id },
      orderBy: [{ createdAt: "asc" }, { summary: "asc" }],
    })
  ).map((signal) => signal.summary);

test("job boards are recognised in links, embeds and scripts", () => {
  const cases = {
    "https://boards.greenhouse.io/rival": "greenhouse:rival",
    "https://job-boards.eu.greenhouse.io/rival/jobs/1": "greenhouse:rival",
    "https://boards.greenhouse.io/embed/job_board?b=1&for=rival": "greenhouse:rival",
    "https://jobs.lever.co/rival/abc": "lever:rival",
    "https://jobs.ashbyhq.com/rival": "ashby:rival",
    "https://apply.workable.com/rival/": "workable:rival",
    "https://apply.workable.com/j/ABC": undefined,
    "https://evil.example/?x=https://jobs.lever.co/rival": undefined,
  };
  for (const [url, expected] of Object.entries(cases)) {
    const found = findBoard([url]);
    assert.equal(found ? `${found.source}:${found.token}` : undefined, expected, url);
  }
});

test("openings are read from a company's own careers page", () => {
  const url = "https://rival.example/careers";
  const result = readCareersPage(
    fakePage(url, {
      links: [
        { text: "Careers", url },
        { text: "Our values", url: `${url}/values` },
        {
          text: "Sales\nAccount Executive\nLondon, UK\nApply",
          url: `${url}/account-executive?r=1`,
        },
        { text: "Account Executive", url: `${url}/account-executive` },
        { text: "Sales Engineer", url: "https://apply.workable.com/j/80F944B28E" },
        { text: "Talk to a manager", url: "https://rival.example/contact" },
      ],
    })
  );
  assert.ok(result.outcome === "read");
  assert.deepEqual(
    result.jobs.map(({ title, location }) => [title, location]),
    [
      ["Account Executive", "London, UK"],
      ["Sales Engineer", null],
    ]
  );

  assert.equal(readCareersPage(fakePage(url, { text: "Join us" })).outcome, "unreadable");
  const none = readCareersPage(fakePage(url, { text: "We have no open positions right now." }));
  assert.ok(none.outcome === "read" && none.jobs.length === 0);
});

test("the first scan is a baseline, then openings and closings become signals", async () => {
  board = [
    { id: 1, title: "Product Designer" },
    { id: 2, title: "Backend Engineer" },
  ];
  await scan();
  assert.deepEqual(await summaries(), []);

  // The board is known now, so the site itself isn't opened again
  pages = {};
  board = [
    { id: 2, title: "Backend Engineer" },
    { id: 3, title: "Account Executive" },
  ];
  await scan();
  await scan();
  assert.deepEqual(await summaries(), [
    "New role: Account Executive (London)",
    "Role closed: Product Designer (London)",
  ]);

  const open = await app.request("GET", `/signals/jobs?competitorId=${target.id}`, session);
  assert.equal(open.body.data.total, 2);
  assert.deepEqual(
    open.body.data.items.map((job: { title: string; department: string }) => job.department),
    ["Sales", "Engineering"],
    "newest first, unknown dates last"
  );
  const closed = await app.request("GET", "/signals/jobs?status=closed", session);
  assert.equal(closed.body.data.items[0].title, "Product Designer");

  const other = await app.register();
  const foreign = await app.request("GET", `/signals/jobs?competitorId=${target.id}`, other);
  assert.equal(foreign.body.data.total, 0);
  const invalid = await app.request("GET", "/signals/jobs?status=nope", session);
  assert.equal(invalid.status, 422);
});

test("an unreachable board fails the scan and closes nothing", async () => {
  board = [{ id: 1, title: "Product Designer" }];
  await scan();
  board = new SourceError("Greenhouse", "unavailable", "HTTP 503");
  await assert.rejects(scan(), (error) => error instanceof ScanError && error.retryable);
  assert.equal(
    await prisma.jobPosting.count({ where: { competitorId: target.id, removedAt: null } }),
    1
  );
});

test("moving from a careers page to a job board doesn't reopen every role", async () => {
  const careers = "https://rival.example/careers";
  pages[careers] = { links: [{ text: "Product Designer", url: `${careers}/designer` }] };
  await scan();
  pages[careers] = { links: [{ text: "Jobs", url: "https://boards.greenhouse.io/rival" }] };
  board = [{ id: 9, title: "Product Designer" }];
  await scan();
  assert.deepEqual(await summaries(), []);
  const [posting, ...rest] = await prisma.jobPosting.findMany({
    where: { competitorId: target.id },
  });
  assert.equal(rest.length, 0);
  assert.equal(posting?.externalId, "greenhouse:rival:9");
});

test("a role missing from a self-built page for one day isn't closed yet", async () => {
  const careers = "https://rival.example/careers";
  const link = (title: string) => ({ text: title, url: `${careers}/${title.replace(/ /g, "-")}` });
  pages[careers] = { links: [link("Product Designer"), link("Data Engineer")] };
  await scan();
  pages[careers] = { links: [link("Data Engineer")] };
  await scan();
  assert.deepEqual(await summaries(), []);

  await prisma.jobPosting.updateMany({
    where: { competitorId: target.id, title: "Product Designer" },
    data: { lastSeenAt: daysAgo(2) },
  });
  await scan();
  assert.deepEqual(await summaries(), ["Role closed: Product Designer"]);
});

test("a sudden run of enterprise sales roles stands out, once", async () => {
  await scan();
  const today = new Date().toISOString();
  board = [
    { id: 1, title: "Enterprise Account Executive", first_published: today },
    { id: 2, title: "Strategic Account Manager", first_published: today },
    { id: 3, title: "Sales Engineer", first_published: today },
  ];
  await scan();
  const surge = "Hiring surge in Sales: 3 roles opened in two weeks, 2 of them enterprise";
  assert.ok((await summaries()).includes(surge));
  const signal = await prisma.signal.findFirst({ where: { summary: surge } });
  assert.equal(signal?.severity, "HIGH");

  board = [...board, { id: 4, title: "Sales Manager", first_published: today }];
  await scan();
  assert.equal((await summaries()).filter((text) => text.startsWith("Hiring surge")).length, 1);
});

test("many openings at once become one signal", async () => {
  await scan();
  board = Array.from({ length: 12 }, (_, id) => ({ id: id + 1, title: "Backend Engineer" }));
  await scan();
  const texts = await summaries();
  assert.ok(texts.includes("12 new roles, mostly in Engineering (12)"));
  assert.ok(!texts.some((text) => text.startsWith("New role:")));
});

test("surges are judged against a department's usual pace", () => {
  const posting = (department: string, days: number) => ({
    department,
    postedAt: daysAgo(days),
    scannedAt: daysAgo(days),
    removedAt: null,
  });
  const steady = Array.from({ length: 21 }, (_, i) => posting("Engineering", i * 4));
  const burst = [1, 2, 3, 40].map((days) => posting("Sales", days));
  assert.deepEqual(
    findSurges([...steady, ...burst]).map((surge) => surge.department),
    ["Sales"]
  );
  assert.deepEqual(findSurges([posting("Design", 1), posting("Design", 2)]), []);
});

test("the department mix counts what was open at the end of each week", () => {
  const mix = buildDepartmentMix([
    { department: "Sales", postedAt: null, scannedAt: daysAgo(15), removedAt: daysAgo(3) },
    { department: "Sales", postedAt: daysAgo(2), scannedAt: daysAgo(2), removedAt: null },
    { department: null, postedAt: null, scannedAt: daysAgo(15), removedAt: null },
  ]);
  assert.deepEqual(mix.departments, [
    { department: "Sales", open: 1, openedRecently: 1 },
    { department: "Unsorted", open: 1, openedRecently: 0 },
  ]);
  assert.deepEqual(
    mix.weeks.map((week) => week.counts),
    [
      { Sales: 1, Unsorted: 1 },
      { Sales: 1, Unsorted: 1 },
      { Sales: 1, Unsorted: 1 },
    ]
  );
});
