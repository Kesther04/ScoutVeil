import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let owner: Session;
let outsider: Session;
let competitorId: string;
let signalId: string;

before(async () => {
  app = await startApp();
  [owner, outsider] = await Promise.all([app.register("Owner"), app.register("Outsider")]);

  const { organizationId } = owner;
  const competitor = await prisma.competitor.create({
    data: { organizationId, name: "Secret", domain: "secret.example" },
  });
  competitorId = competitor.id;
  const signal = await prisma.signal.create({
    data: { organizationId, competitorId, signalType: "WEBSITE", summary: "Secret change" },
  });
  signalId = signal.id;
});
after(() => app.close());

test("the owner can read their data", async () => {
  assert.equal((await app.request("GET", `/competitors/${competitorId}`, owner)).status, 200);
  assert.equal((await app.request("GET", `/signals/website/${signalId}`, owner)).status, 200);
});

test("another organization's lists never include it", async () => {
  for (const path of [
    "/competitors",
    "/signals/website",
    `/signals/website?competitorId=${competitorId}`,
  ]) {
    const { status, body } = await app.request("GET", path, outsider);
    assert.equal(status, 200, path);
    assert.deepEqual(body.data, [], path);
  }
  const history = await app.request(
    "GET",
    `/signals/history?competitorId=${competitorId}`,
    outsider
  );
  assert.deepEqual(history.body.data, { items: [], total: 0 });
  const { body } = await app.request("GET", "/dashboard/summary", outsider);
  assert.deepEqual(body.data, { totalCompetitors: 0, changesThisWeek: 0, competitors: [] });
});

test("another organization can't read, change or delete it by ID", async () => {
  const attempts = [
    ["GET", `/competitors/${competitorId}`, undefined],
    ["PATCH", `/competitors/${competitorId}`, { name: "Hacked" }],
    ["DELETE", `/competitors/${competitorId}`, undefined],
    ["GET", `/signals/website/${signalId}`, undefined],
  ] as const;
  for (const [method, path, body] of attempts) {
    assert.equal((await app.request(method, path, { ...outsider, body })).status, 404, path);
  }
  const competitor = await prisma.competitor.findUniqueOrThrow({ where: { id: competitorId } });
  assert.equal(competitor.name, "Secret");
});

test("members list only shows your own organization", async () => {
  const { body } = await app.request("GET", "/organizations/current/members", outsider);
  assert.deepEqual(
    body.data.map((member: { email: string }) => member.email),
    [outsider.email]
  );
});

test("the database rejects a row filed under the wrong organization", async () => {
  await assert.rejects(
    prisma.signal.create({
      data: {
        organizationId: outsider.organizationId,
        competitorId,
        signalType: "DNS",
        summary: "Misfiled",
      },
    })
  );
});

test("signed-out requests are rejected", async () => {
  for (const path of [
    "/competitors",
    "/signals/website",
    "/signals/history",
    "/dashboard/summary",
    "/organizations/current",
  ]) {
    assert.equal((await app.request("GET", path)).status, 401, path);
  }
});
