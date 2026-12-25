import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import type { ThreatLevel } from "@prisma/client";
import * as groq from "../src/infrastructure/ai/groq";
import { registerEventSubscribers } from "../src/infrastructure/events/subscribers";
import { signalDetected } from "../src/infrastructure/events/signal.events";
import { runAlertJob } from "../src/infrastructure/jobs/alert.job";
import { getAlertQueue } from "../src/infrastructure/queues/alert.queue";
import { closeQueues } from "../src/infrastructure/queues/connection";
import { getThreatScoreQueue } from "../src/infrastructure/queues/threat-score.queue";
import { renderAlertEmail } from "../src/modules/ai-interpretation/alerts/alert.dispatcher";
import { digestRepository } from "../src/modules/ai-interpretation/digest/digest.repository";
import { buildEvidence } from "../src/modules/ai-interpretation/evidence";
import { checkRecommendations } from "../src/modules/ai-interpretation/recommendations/recommendation.ai";
import { prisma } from "../src/shared/database";
import * as email from "../src/shared/utils/email";
import { startApp, waitFor, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let competitorId: string;
let sent: { to: string; subject: string; idempotencyKey?: string }[];
let isMailDown: boolean;
let answer: unknown;

before(async () => {
  mock.method(groq, "askForJson", async () => answer);
  mock.method(email, "sendEmail", async (message: (typeof sent)[number]) => {
    if (isMailDown) throw new Error("mail is down");
    sent.push(message);
  });
  registerEventSubscribers();
  app = await startApp();
});
beforeEach(async () => {
  session = await app.register();
  sent = [];
  isMailDown = false;
  answer = null;
  const { id } = await prisma.competitor.create({
    data: { organizationId: session.organizationId, domain: "rivalco.example", name: "Rivalco" },
  });
  competitorId = id;
});
after(async () => {
  await getAlertQueue().obliterate({ force: true });
  await getThreatScoreQueue().obliterate({ force: true });
  await closeQueues();
  await app.close();
});

const addSignal = (summary: string, severity: ThreatLevel = "HIGH", hoursAgo = 0) =>
  prisma.signal.create({
    data: {
      competitorId,
      organizationId: session.organizationId,
      signalType: "WEBSITE",
      severity,
      summary,
      evidence: { pageType: "pricing", changes: [{ kind: "price_changed" }] },
      createdAt: new Date(Date.now() - hoursAgo * 3_600_000),
    },
  });
const run = () => runAlertJob({ data: { competitorId } });
const call = (method: string, path: string, body?: unknown, token = session.token) =>
  app.request(method, `/ai${path}`, { token, body });

test("an important signal becomes an alert, an email and a recommendation, once", async () => {
  await addSignal("Pro price changed from $49 to $79");
  await addSignal("New post: Seven habits", "LOW");
  await addSignal("Team price changed from $99 to $149", "HIGH", 30);
  await run();
  await run();

  const { body } = await call("GET", "/alerts");
  assert.equal(body.data.total, 1);
  assert.equal(body.data.unread, 1);
  const [alert] = body.data.items;
  assert.equal(alert.signal.summary, "Pro price changed from $49 to $79");
  assert.equal(alert.recommendation.title, "Compare your pricing page with theirs");
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.to, session.email);
  assert.equal(sent[0]!.subject, "Rivalco: Pro price changed from $49 to $79");
});

test("several finds share one email", async () => {
  await addSignal("Pro price changed from $49 to $79");
  await addSignal("Plan removed: Free ($0)");
  await run();
  assert.equal(sent.length, 1);
  assert.equal(sent[0]!.subject, "Rivalco: 2 important changes");
});

test("an email that failed goes out on the next try, without new alerts", async () => {
  await addSignal("Pro price changed from $49 to $79");
  isMailDown = true;
  await assert.rejects(run());
  isMailDown = false;
  await run();
  await run();
  assert.equal(sent.length, 1);
  assert.equal((await call("GET", "/alerts")).body.data.total, 1);
});

test("the model's advice is used when it holds up, and dropped when it invents", async () => {
  const good = {
    signal: "S1",
    title: "Offer their users a switch",
    detail: "Point to the jump to $79.",
  };
  answer = { recommendations: [good] };
  await addSignal("Pro price changed from $49 to $79");
  await run();
  answer = { recommendations: [{ ...good, detail: "They lost 300 customers." }] };
  await addSignal("Team price changed from $99 to $149");
  await run();
  const { body } = await call("GET", "/recommendations");
  assert.deepEqual(body.data.items.map(({ title }: { title: string }) => title).sort(), [
    "Compare your pricing page with theirs",
    "Offer their users a switch",
  ]);
});

test("every new signal gets exactly one recommendation, earlier ones none", async () => {
  const earlier = await addSignal("Pro price changed from $49 to $79", "HIGH", 100);
  const fresh = await addSignal("Plan removed: Free ($0)");
  const evidence = buildEvidence([fresh], [earlier]);
  const refOf = (id: string) => evidence.find(({ signal }) => signal.id === id)!.ref;
  const advice = { title: "Welcome their free users", detail: "Tell them how to move over." };
  const check = (...signals: string[]) =>
    checkRecommendations(
      { recommendations: signals.map((signal) => ({ signal, ...advice })) },
      "Rivalco",
      evidence
    );
  assert.deepEqual(check(refOf(fresh.id)), []);
  assert.match(check().join(), /exactly one/);
  assert.match(check(refOf(fresh.id), refOf(earlier.id)).join(), /no recommendation/);
});

test("people choose what interrupts them", async () => {
  const defaults = (await call("GET", "/alerts/preferences")).body.data;
  assert.equal(defaults.email && defaults.inApp && defaults.weeklyDigest, true);
  assert.equal(defaults.categories.length, 7);

  await call("PATCH", "/alerts/preferences", { email: false });
  await addSignal("Pro price changed from $49 to $79");
  await run();
  assert.equal(sent.length, 0);
  assert.equal((await call("GET", "/alerts")).body.data.total, 1);

  const { body } = await call("PATCH", "/alerts/preferences", {
    email: true,
    categories: ["hiring"],
  });
  assert.deepEqual(body.data.categories, ["hiring"]);
  await addSignal("Plan removed: Free ($0)");
  await run();
  // Nothing old is sent after all, and the muted kind stays silent
  assert.equal(sent.length, 0);
  assert.equal((await call("GET", "/alerts")).body.data.total, 1);
  // What to do about it is still there to be looked up
  assert.equal((await call("GET", "/recommendations")).body.data.total, 2);

  assert.equal((await call("PATCH", "/alerts/preferences", {})).status, 422);
  assert.equal((await call("PATCH", "/alerts/preferences", { categories: ["x"] })).status, 422);
});

test("the weekly email can be turned off", async () => {
  const readers = () => digestRepository.listReaders(session.organizationId);
  assert.equal((await readers()).length, 1);
  await call("PATCH", "/alerts/preferences", { weeklyDigest: false });
  assert.equal((await readers()).length, 0);
});

test("alerts can be read and recommendations done, by their owners only", async () => {
  await addSignal("Pro price changed from $49 to $79");
  await addSignal("Plan removed: Free ($0)");
  await run();
  const alerts = (await call("GET", "/alerts")).body.data.items;
  const [advice] = (await call("GET", `/recommendations?competitorId=${competitorId}`)).body.data
    .items;

  const stranger = await app.register();
  for (const [path, change] of [
    [`/alerts/${alerts[0].id}`, { read: true }],
    [`/recommendations/${advice.id}`, { actioned: true }],
  ] as const) {
    assert.equal((await call("PATCH", path, change, stranger.token)).status, 404);
    assert.equal((await call("PATCH", path, change)).status, 204);
  }
  await call("POST", "/alerts/read-all", undefined, stranger.token);
  assert.equal((await call("GET", "/alerts", undefined, stranger.token)).body.data.total, 0);
  assert.equal(
    (await call("GET", "/recommendations", undefined, stranger.token)).body.data.total,
    0
  );

  assert.equal((await call("GET", "/alerts?unread=true")).body.data.total, 1);
  assert.equal((await call("GET", "/recommendations?status=open")).body.data.total, 1);
  assert.equal((await call("GET", "/recommendations?status=done")).body.data.total, 1);
  await call("POST", "/alerts/read-all");
  assert.equal((await call("GET", "/alerts")).body.data.unread, 0);
});

test("only important signals start the alert job, one for a burst", async () => {
  const mine = async () =>
    (await getAlertQueue().getJobs(["delayed", "waiting"])).filter(
      ({ data }) => data.competitorId === competitorId
    );
  signalDetected.emit(await addSignal("New post: Seven habits", "LOW"));
  signalDetected.emit(await addSignal("Pro price changed from $49 to $79"));
  signalDetected.emit(await addSignal("Plan removed: Free ($0)"));
  await waitFor(async () => (await mine()).length > 0);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.equal((await mine()).length, 1);
});

test("the email escapes what comes from other websites", () => {
  const { subject, html } = renderAlertEmail([
    {
      title: "New plan: <img src=x>\nBcc: someone",
      message: "Do <b>this</b>",
      competitor: { name: "A & B" },
      signal: { summary: "", sourceUrl: "javascript:alert(1)" },
    },
  ]);
  assert.ok(!subject.includes("\n"));
  assert.ok(!html.includes("<img") && !html.includes("<b>") && !html.includes("javascript:"));
  assert.ok(html.includes("A &amp; B"));
});
