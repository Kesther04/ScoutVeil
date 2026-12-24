import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import { prisma } from "../src/shared/database";
import { websiteService } from "../src/modules/signal-monitor/website/website.service";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
before(async () => {
  mock.method(websiteService, "scanCompetitor", async () => []);
  app = await startApp();
});
after(() => app.close());

const add = (session: Session, domain: string) =>
  app.request("POST", "/competitors", { ...session, body: { domain } });

test("a pasted URL is stored as its domain, and duplicates are refused", async () => {
  const session = await app.register();
  const first = await add(session, "https://www.Crayon.co/pricing");
  assert.equal(first.status, 201);
  assert.equal(first.body.data.domain, "crayon.co");
  assert.equal(first.body.data.name, "crayon.co");

  const second = await add(session, "crayon.co");
  assert.equal(second.status, 409);
});

test("an invalid domain is a field error", async () => {
  const response = await add(await app.register(), "http://127.0.0.1");
  assert.equal(response.status, 422);
  assert.ok(response.body.errors.domain);
});

test("the free plan stops at three, even with simultaneous requests", async () => {
  const session = await app.register();
  const responses = await Promise.all(
    [1, 2, 3, 4, 5, 6].map((n) => add(session, `rival${n}.example`))
  );
  const statuses = responses.map((response) => response.status).sort();
  assert.deepEqual(statuses, [201, 201, 201, 403, 403, 403]);
  const refused = responses.find((response) => response.status === 403);
  assert.equal(refused?.body.code, "PLAN_LIMIT_REACHED");
});

test("the paid plan allows ten", async () => {
  const session = await app.register();
  const { organizationId } = session;
  await prisma.organization.update({ where: { id: organizationId }, data: { plan: "PAID" } });
  for (let n = 1; n <= 10; n++) {
    assert.equal((await add(session, `rival${n}.example`)).status, 201);
  }
  assert.equal((await add(session, "rival11.example")).status, 403);
});

test("rename, pause and remove", async () => {
  const session = await app.register();
  const { id } = (await add(session, "rival.example")).body.data;
  const path = `/competitors/${id}`;

  const updated = await app.request("PATCH", path, {
    ...session,
    body: { name: "Rival", status: "paused" },
  });
  assert.equal(updated.body.data.name, "Rival");
  assert.equal(updated.body.data.status, "paused");

  assert.equal((await app.request("DELETE", path, session)).status, 204);
  assert.equal((await app.request("GET", path, session)).status, 404);
});
