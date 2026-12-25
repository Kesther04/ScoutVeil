import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import * as groq from "../src/infrastructure/ai/groq";
import { runDigestJob } from "../src/infrastructure/jobs/weekly-digest.job";
import { getDigestQueue } from "../src/infrastructure/queues/digest.queue";
import { closeQueues } from "../src/infrastructure/queues/connection";
import { renderDigestEmail } from "../src/modules/ai-interpretation/digest/digest.email";
import { checkDigest } from "../src/modules/ai-interpretation/digest/digest.parser";
import type { DigestAnswer } from "../src/modules/ai-interpretation/digest/digest.prompt";
import { writeDigestByRules } from "../src/modules/ai-interpretation/digest/digest.rules";
import { lastWeek, periodUntil } from "../src/modules/ai-interpretation/digest/digest.service";
import { buildEvidence, checkClaim, tidy } from "../src/modules/ai-interpretation/evidence";
import { checkStories } from "../src/modules/ai-interpretation/narrative/narrative.ai";
import { findStoriesByTheme } from "../src/modules/ai-interpretation/narrative/narrative.service";
import { computeThreatScore } from "../src/modules/ai-interpretation/threat-score/threatscore.calculator";
import { prisma } from "../src/shared/database";
import { HISTORIES, PERIOD_END, TRACKED_SINCE } from "./fixtures/histories";
import { startApp, type Session } from "./helpers";

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
type Request = { name: string; input: { problemsToFix?: string[]; signals: { ref: string }[] } };
let asked: Request[];
/** What the fake model says. Null: there is no model. */
let answer: (request: Request) => unknown;

before(async () => {
  mock.method(groq, "askForJson", async (request: Request) => {
    asked.push(request);
    return answer(request);
  });
  app = await startApp();
});
beforeEach(async () => {
  session = await app.register();
  asked = [];
  answer = () => null;
});
after(async () => {
  await getDigestQueue().obliterate({ force: true });
  await closeQueues();
  await app.close();
});

const history = (name: string) => HISTORIES.find((item) => item.name === name)!;
const freshOf = (name: string) =>
  history(name).signals.filter(({ detectedAt }) => detectedAt >= periodUntil(PERIOD_END).start);
const scoreOf = (name: string) =>
  computeThreatScore(history(name).signals, TRACKED_SINCE, PERIOD_END);

test("the weekly period ends on the last Monday", () => {
  const end = (now: string) => lastWeek(new Date(now)).end.toISOString().slice(0, 10);
  assert.equal(end("2026-03-09T07:00:00Z"), "2026-03-09");
  assert.equal(end("2026-03-15T23:00:00Z"), "2026-03-09");
  assert.equal(end("2026-03-16T00:00:00Z"), "2026-03-16");
});

test("a claim is checked against the signals it cites", () => {
  const evidence = buildEvidence(freshOf("Cheapr"));
  const ref = evidence.find(({ signal }) => signal.summary.startsWith("Pro price"))!.ref;
  const problems = (text: string, signals = [ref]) =>
    checkClaim({ text, signals }, evidence, { maxWords: 20, facts: "Cheapr" });

  assert.deepEqual(problems("Cheapr cut its Pro plan from €99 to €59."), []);
  assert.match(problems("Cheapr cut its Pro plan to €49.")[0]!, /numbers.*49/);
  assert.match(problems("The cut follows a loss to Stripe.")[0]!, /names.*Stripe/);
  assert.match(problems("Prices fell.", [])[0]!, /cites no signal/);
  assert.match(problems("Prices fell.", ["S99"])[0]!, /S99/);
  assert.match(problems("word ".repeat(30))[0]!, /30 words/);
});

test("vague amounts and closed roles read as hiring are caught", () => {
  const check = (name: string, start: string, text: string) => {
    const evidence = buildEvidence(freshOf(name));
    const { ref } = evidence.find(({ signal }) => signal.summary.startsWith(start))!;
    return checkClaim({ text, signals: [ref] }, evidence, { maxWords: 20, facts: name });
  };
  assert.match(check("Shrinkwrap", "14 roles", "They posted dozens of roles.").join(), /dozens/);
  assert.match(check("Shrinkwrap", "14 roles", "Aggressive hiring goes on.").join(), /closed/);
  assert.match(check("Shrinkwrap", "14 roles", "Fifteen roles were closed.").join(), /15/);
  assert.deepEqual(check("Shrinkwrap", "14 roles", "Fourteen roles were closed."), []);
  assert.deepEqual(check("Shrinkwrap", "14 roles", "Closures suggest a pullback in hiring."), []);
});

test("texts written to steer a language model never reach it", () => {
  const seen = buildEvidence(freshOf("Trickster")).map(({ signal }) => signal.summary);
  assert.deepEqual(seen, ["Starter price changed from $19 to $24"]);
});

test("small slips are put right without asking again", () => {
  assert.equal(
    tidy("Prices fell (S1, S4) and roles\u2011opened [S2]."),
    "Prices fell and roles-opened."
  );
});

test("a story needs three signals of two kinds", () => {
  const evidence = buildEvidence(history("Rivalco").signals);
  const story = (signals: string[]) =>
    checkStories(
      [{ title: "Moving upmarket", description: "Roles opened.", signals }],
      "Rivalco",
      evidence
    );
  assert.deepEqual(story(evidence.map(({ ref }) => ref)), []);
  assert.match(story(["S1", "S2"]).join(), /needs 3 signals/);
});

test("ten histories: without a model, every digest holds up to the same checks", () => {
  assert.equal(HISTORIES.length, 10);
  for (const { name, signals, isStory } of HISTORIES) {
    const fresh = freshOf(name);
    const digest = writeDigestByRules(name, fresh, scoreOf(name));
    assert.ok(digest.headline.length <= 111, name);
    assert.ok(digest.summary.length <= 5, name);
    if (fresh.length === 0) {
      assert.equal(digest.headline, `A quiet week for ${name}`);
      assert.deepEqual(digest.actions, []);
    } else {
      assert.ok(digest.summary.every((item) => item.signals.length > 0));
    }
    // Trivial weeks don't call for action
    if (fresh.every(({ severity }) => severity === "LOW"))
      assert.deepEqual(digest.actions, [], name);
    const stories = findStoriesByTheme(name, signals);
    if (isStory !== null) assert.equal(stories.length > 0, isStory, name);
  }
});

const honest = (refs: string[]): DigestAnswer => ({
  headline: "Rivalco adds an enterprise plan",
  summary: [{ text: "An Enterprise plan with custom pricing appeared.", signals: refs }],
  reasoning: { text: "The score is high because of the new plan.", signals: refs },
  actions: [
    { title: "Compare your plans", detail: "Put yours next to their new one.", signals: refs },
  ],
});

test("an answer that invents, rambles or shouts is turned down", () => {
  const evidence = buildEvidence(freshOf("Rivalco"));
  const ref = evidence.find(({ signal }) => signal.summary.startsWith("New plan"))!.ref;
  const context = { company: "Rivalco", score: scoreOf("Rivalco") };
  const check = (change: Partial<DigestAnswer>) =>
    checkDigest({ ...honest([ref]), ...change }, evidence, context);
  assert.deepEqual(check({}), []);
  assert.match(check({ headline: "Rivalco wins Microsoft as a customer" }).join(), /Microsoft/);
  assert.match(check({ summary: [] }).join(), /empty/);
  assert.match(
    check({ reasoning: { text: "This is a game-changing move.", signals: [ref] } }).join(),
    /game-changing/
  );
});

const DAY_MS = 86_400_000;
async function addCompetitor(
  name: string,
  signals: { summary: string; type?: "WEBSITE" | "JOB_POSTING" }[]
) {
  const { organizationId } = session;
  const at = new Date(lastWeek().end.getTime() - 2 * DAY_MS);
  const competitor = await prisma.competitor.create({
    data: { organizationId, domain: `${name.toLowerCase()}.example`, name },
  });
  await prisma.signal.createMany({
    data: signals.map(({ summary, type = "WEBSITE" }) => ({
      organizationId,
      competitorId: competitor.id,
      signalType: type,
      severity: "HIGH",
      summary,
      evidence:
        type === "WEBSITE" ? { pageType: "pricing", changes: [{ kind: "plan_added" }] } : {},
      detectedAt: at,
    })),
  });
  return competitor;
}
const runWeek = () =>
  runDigestJob({
    data: {
      organizationId: session.organizationId,
      periodEnd: lastWeek().end.toISOString(),
      sendEmail: true,
    },
  });

test("a bad answer is sent back with what's wrong, and a good one is kept", async () => {
  await addCompetitor("Rivalco", [{ summary: "New plan: Enterprise (Custom pricing)" }]);
  answer = ({ input }) =>
    input.problemsToFix
      ? honest(["S1"])
      : { ...honest(["S1"]), headline: "Rivalco sold for $900M" };
  await runWeek();
  assert.equal(asked.length, 2);
  assert.match(asked[1]!.input.problemsToFix!.join(), /900/);

  const { body } = await app.request("GET", "/ai/digests", { token: session.token });
  const [digest] = body.data.digests;
  assert.equal(digest.content.writtenBy, "model");
  assert.equal(digest.content.headline, "Rivalco adds an enterprise plan");
  assert.equal(
    digest.content.summary[0].signals[0].summary,
    "New plan: Enterprise (Custom pricing)"
  );
  assert.equal(digest.scoreChange, null);

  // Running the same week again changes and costs nothing
  await runWeek();
  assert.equal(asked.length, 2);
});

test("when the model never gets it right, the digest is written from the signals", async () => {
  await addCompetitor("Rivalco", [{ summary: "New plan: Enterprise (Custom pricing)" }]);
  answer = () => honest(["S7"]);
  await runWeek();
  assert.equal(asked.length, 3);
  const stored = await prisma.digest.findFirstOrThrow({
    where: { organizationId: session.organizationId },
  });
  assert.equal((stored.content as { writtenBy: string }).writtenBy, "rules");
  assert.equal(stored.rawAiOutput, null);
  assert.ok(stored.emailedAt);
});

test("a week without signals never reaches the model", async () => {
  await addCompetitor("Quietstack", []);
  await runWeek();
  assert.equal(asked.length, 0);
  const { body } = await app.request("GET", "/ai/digests", { token: session.token });
  assert.equal(body.data.digests[0].content.headline, "A quiet week for Quietstack");
});

test("a story that goes on is updated, not told twice", async () => {
  const { id } = await addCompetitor("Rivalco", [
    { summary: "New plan: Enterprise (Custom pricing)" },
    { summary: "New role: Enterprise Account Executive", type: "JOB_POSTING" },
    { summary: "New role: Enterprise Solutions Engineer", type: "JOB_POSTING" },
  ]);
  await runWeek();
  await prisma.digest.deleteMany({ where: { competitorId: id } });
  await runWeek();
  const { body } = await app.request("GET", "/ai/narratives", { token: session.token });
  assert.equal(body.data.length, 1);
  assert.equal(body.data[0].signals.length, 3);

  const stranger = await app.register();
  for (const path of ["/ai/narratives", "/ai/digests"]) {
    const hidden = await app.request("GET", path, { token: stranger.token });
    assert.ok(hidden.body.data === null || hidden.body.data.length === 0);
  }
});

test("an extra digest can be asked for, but not over and over", async () => {
  const ask = () => app.request("POST", "/ai/digests", { token: session.token });
  assert.equal((await ask()).status, 409);
  await addCompetitor("Rivalco", [{ summary: "New plan: Enterprise (Custom pricing)" }]);
  const { status, body } = await ask();
  assert.equal(status, 202);
  assert.equal(body.data.count, 1);
  await runDigestJob({
    data: { organizationId: session.organizationId, periodEnd: body.data.periodEnd },
  });
  assert.equal((await ask()).status, 409);
});

test("the weekly round queues each organization once", async () => {
  await addCompetitor("Rivalco", []);
  await runDigestJob({ data: {} });
  await runDigestJob({ data: {} });
  const jobs = await getDigestQueue().getJobs(["waiting", "prioritized"]);
  const mine = jobs.filter(({ data }) => data.organizationId === session.organizationId);
  assert.equal(mine.length, 1);
  assert.equal(mine[0]!.data.sendEmail, true);
});

test("the email escapes what comes from other websites", () => {
  const summary = 'New plan: <img src=x onerror="alert(1)">';
  const signal = { ...freshOf("Rivalco")[0]!, summary };
  const { headline, ...rest } = writeDigestByRules("A & B", [signal], scoreOf("Rivalco"));
  const email = renderDigestEmail(
    [
      {
        id: "d",
        competitorId: "c",
        competitorName: "A & B",
        score: 75,
        level: "high",
        scoreChange: 12,
        signalCount: 1,
        content: { headline, ...rest, stories: [] },
      },
    ],
    periodUntil(PERIOD_END)
  );
  assert.ok(!email.html.includes("<img"));
  assert.ok(email.html.includes("A &amp; B"));
  assert.match(email.text, /High threat, 75 of 100 \(up 12\)/);
  assert.match(email.text, /Mar 2 to Mar 8/);
});
