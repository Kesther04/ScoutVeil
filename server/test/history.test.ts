import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { changelogRepository } from "../src/modules/signal-monitor/change-log/changelog.repository";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let rivalId: string;

type Entry = { summary: string; type: string; source: string | null };
async function getHistory(query = "") {
  const { status, body } = await app.request("GET", `/signals/history${query}`, session);
  assert.equal(status, 200, JSON.stringify(body));
  return {
    total: body.data.total as number,
    items: body.data.items as Entry[],
    summaries: body.data.items.map((item: Entry) => item.summary),
  };
}

before(async () => {
  app = await startApp();
  session = await app.register();
  const { organizationId } = session;
  const [rival, other] = await Promise.all(
    ["rival.example", "other.example"].map((domain) =>
      prisma.competitor.create({ data: { organizationId, domain, name: domain } })
    )
  );
  rivalId = rival!.id;

  const entries = [
    { competitorId: rivalId, signalType: "WEBSITE", summary: "price", at: "2026-03-01T09:00:00Z" },
    {
      competitorId: rivalId,
      signalType: "JOB_POSTING",
      summary: "job",
      at: "2026-03-02T00:00:00Z",
    },
    {
      competitorId: other!.id,
      signalType: "SUBDOMAIN",
      summary: "sub",
      at: "2026-03-02T00:00:00Z",
    },
    { competitorId: rivalId, signalType: "DNS", summary: "dns", at: "2026-03-05T23:59:59Z" },
  ] as const;
  for (const { at, ...entry } of entries) {
    await changelogRepository.record(prisma, {
      ...entry,
      organizationId,
      severity: "LOW",
      sourceTable: "test",
      sourceRef: entry.summary,
      detectedAt: new Date(at),
      ...(entry.signalType === "SUBDOMAIN" ? { sourceLabel: "Certificate logs" } : {}),
    });
  }
});
after(() => app.close());

test("every kind of signal is in one timeline, newest first", async () => {
  const { summaries, total, items } = await getHistory();
  assert.equal(total, 4);
  assert.equal(summaries[0], "dns");
  assert.equal(summaries[3], "price");
  const subdomain = items.find(({ type }) => type === "subdomain");
  assert.equal(subdomain?.source, "Certificate logs");
});

test("filters by competitor, type and dates, alone and together", async () => {
  assert.equal((await getHistory(`?competitorId=${rivalId}`)).total, 3);
  assert.deepEqual((await getHistory("?type=job_posting")).summaries, ["job"]);
  // The start is included and the end isn't, so days line up without overlap
  const day = "?from=2026-03-02T00:00:00Z&to=2026-03-05T23:59:59Z";
  assert.deepEqual((await getHistory(day)).summaries.sort(), ["job", "sub"]);
  assert.deepEqual((await getHistory(`${day}&competitorId=${rivalId}`)).summaries, ["job"]);
  // A cleared filter is no filter
  assert.equal((await getHistory("?type=&from=&competitorId=")).total, 4);
});

test("finds words in the summary or the competitor's name", async () => {
  assert.deepEqual((await getHistory("?q=PRI")).summaries, ["price"]);
  // Every word has to match, in either place
  assert.deepEqual((await getHistory("?q=rival%20price")).summaries, ["price"]);
  assert.equal((await getHistory("?q=other%20price")).total, 0);
});

test("pages never repeat or skip an entry", async () => {
  const pages = await Promise.all(
    [0, 1, 2, 3].map((offset) => getHistory(`?limit=1&offset=${offset}`))
  );
  assert.equal(new Set(pages.flatMap(({ summaries }) => summaries)).size, 4);
  assert.equal(pages[0]?.total, 4);
});

test("unusable filters are explained, not ignored", async () => {
  for (const query of [
    "type=nonsense",
    "from=yesterday",
    "limit=1000",
    "from=2026-03-05T00:00:00Z&to=2026-03-01T00:00:00Z",
  ]) {
    const { status } = await app.request("GET", `/signals/history?${query}`, session);
    assert.equal(status, 422, query);
  }
});

test("the last change can be of any kind", async () => {
  const { body } = await app.request("GET", `/competitors/${rivalId}`, session);
  assert.equal(body.data.lastChangeSummary, "dns");
  assert.equal(body.data.lastChangeType, "dns");
  assert.equal(body.data.lastChangePageType, null);
});
