import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let stranger: Session;

async function search(q: string, as = session) {
  const { status, body } = await app.request("GET", `/search?q=${encodeURIComponent(q)}`, as);
  assert.equal(status, 200, JSON.stringify(body));
  const { competitors, signals, subdomains } = body.data;
  return {
    data: body.data,
    competitors: competitors.items.map((item: { name: string }) => item.name),
    signals: signals.items.map((item: { summary: string }) => item.summary),
    subdomains: subdomains.items.map((item: { hostname: string }) => item.hostname),
  };
}

before(async () => {
  app = await startApp();
  [session, stranger] = await Promise.all([app.register(), app.register()]);
  const { organizationId } = session;
  const competitor = await prisma.competitor.create({
    data: { organizationId, name: "Rivalco", domain: "rival.example" },
  });
  const ids = { organizationId, competitorId: competitor.id };
  await prisma.signal.createMany({
    data: ["Pro price up 50% to $30", "Pro price up 500 dollars", "Hiring an a_b tester"].map(
      (summary) => ({ ...ids, summary, signalType: "WEBSITE" as const })
    ),
  });
  await prisma.subdomain.createMany({
    data: Array.from({ length: 7 }, (_, i) => ({ ...ids, hostname: `beta${i}.rival.example` })),
  });
});
after(() => app.close());

test("finds competitors by name or domain, whatever the case", async () => {
  assert.deepEqual((await search("RIVALCO")).competitors, ["Rivalco"]);
  assert.deepEqual((await search("rival.ex")).competitors, ["Rivalco"]);
});

test("each group shows a few results and counts them all", async () => {
  const { data, subdomains, competitors } = await search("beta");
  assert.equal(subdomains.length, 5);
  assert.equal(data.subdomains.total, 7);
  assert.deepEqual(competitors, []);
});

test("symbols are searched for as typed, not as wildcards", async () => {
  assert.deepEqual((await search("50%")).signals, ["Pro price up 50% to $30"]);
  assert.deepEqual((await search("a_b")).signals, ["Hiring an a_b tester"]);
  assert.deepEqual((await search("%%")).competitors, []);
  assert.deepEqual((await search("\\\\")).signals, []);
});

test("another organization's data is never found", async () => {
  const { data } = await search("rival", stranger);
  for (const group of [data.competitors, data.signals, data.subdomains]) {
    assert.deepEqual(group, { items: [], total: 0 });
  }
});

test("a search needs something to look for, and a session", async () => {
  for (const query of ["", "?q=", "?q=a", "?q=%20%20%20", `?q=${"a".repeat(101)}`]) {
    const { status } = await app.request("GET", `/search${query}`, session);
    assert.equal(status, 422, query);
  }
  assert.equal((await app.request("GET", "/search?q=rival")).status, 401);
});
