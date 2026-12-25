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

test("no endpoint shows another organization's records", async () => {
  const ids = await fillEveryTable();
  const own = `competitorId=${competitorId}`;
  const lists = [
    `/signals/website?${own}`,
    `/signals/history?${own}`,
    `/signals/jobs?${own}`,
    `/signals/reviews?${own}`,
    `/signals/social?${own}`,
    `/signals/company?${own}`,
    `/osint/subdomains?${own}`,
    `/osint/dns?${own}`,
    `/osint/ssl?${own}`,
    `/osint/whois?${own}`,
    `/osint/wayback?${own}`,
    `/osint/techstack?${own}`,
    `/ai/narratives?${own}`,
    `/ai/threat-scores?${own}`,
    `/ai/digests?${own}`,
    `/ai/recommendations?${own}`,
    `/ai/alerts?${own}`,
    "/search?q=Secret",
  ];
  for (const path of lists) {
    const mine = await app.request("GET", path, owner);
    assert.equal(mine.status, 200, path);
    assert.match(JSON.stringify(mine.body), /Secret/, `the owner sees something at ${path}`);

    for (const address of [path, path.split("?")[0]!]) {
      if (address === "/search") continue;
      const theirs = await app.request("GET", address, outsider);
      // The search answer may repeat the words that were searched for
      const text = JSON.stringify(theirs.body);
      assert.ok(!text.includes(competitorId) && !/Secret \w/.test(text), `${address}: ${text}`);
    }
  }

  const byId = [
    ["GET", `/osint/wayback/${ids.wayback}/comparison`, undefined],
    ["PATCH", `/ai/alerts/${ids.alert}`, { read: true }],
    ["PATCH", `/ai/recommendations/${ids.recommendation}`, { actioned: true }],
  ] as const;
  for (const [method, path, body] of byId) {
    assert.equal((await app.request(method, path, { ...outsider, body })).status, 404, path);
  }
  assert.ok((await app.request("POST", "/ai/alerts/read-all", outsider)).status < 300);
  const alert = await prisma.alert.findUniqueOrThrow({ where: { id: ids.alert } });
  assert.equal(alert.read, false, "marking all as read only touches your own alerts");
});

/** One recognisable record of every kind, all belonging to the owner. */
async function fillEveryTable() {
  const base = { competitorId, organizationId: owner.organizationId };
  const now = new Date();
  const later = new Date(now.getTime() + 30 * 86_400_000);
  await prisma.jobPosting.create({
    data: {
      ...base,
      externalId: "1",
      source: "lever",
      title: "Secret job",
      url: "https://s.example",
    },
  });
  await prisma.review.create({
    data: { ...base, externalId: "1", source: "g2", content: "Secret review", rating: 4 },
  });
  await prisma.socialPost.create({
    data: {
      ...base,
      externalId: "1",
      platform: "x",
      url: "https://s.example",
      content: "Secret post",
      postedAt: now,
    },
  });
  await prisma.companySignal.create({
    data: {
      ...base,
      externalId: "1",
      type: "press",
      source: "blog",
      title: "Secret news",
      sourceUrl: "https://s.example",
      occurredAt: now,
    },
  });
  await prisma.subdomain.create({ data: { ...base, hostname: "Secret host" } });
  await prisma.dnsRecord.create({ data: { ...base, recordType: "TXT", value: "Secret value" } });
  await prisma.sslCertificate.create({
    data: {
      ...base,
      subject: "Secret cert",
      issuer: "Secret issuer",
      expiresAt: later,
      issuedAt: now,
    },
  });
  await prisma.whoisRecord.create({ data: { ...base, registrar: "Secret registrar" } });
  await prisma.techStackEntry.create({ data: { ...base, technology: "Secret tool" } });
  const wayback = await prisma.waybackSnapshot.create({
    data: {
      ...base,
      snapshotUrl: "https://web.archive.org/x",
      capturedAt: now,
      readAt: now,
      rawContent: "Secret page",
      diffSummary: "Secret edit",
    },
  });
  await prisma.narrative.create({
    data: {
      ...base,
      title: "Secret plan",
      description: "Secret plan",
      linkedSignalIds: [signalId],
    },
  });
  await prisma.threatScore.create({
    data: { ...base, score: 50, level: "MEDIUM", reasoning: "Secret reason" },
  });
  await prisma.digest.create({
    data: {
      ...base,
      summary: "Secret digest",
      content: {},
      score: 50,
      level: "MEDIUM",
      signalCount: 1,
      periodStart: new Date(now.getTime() - 7 * 86_400_000),
      periodEnd: now,
    },
  });
  const recommendation = await prisma.recommendation.create({
    data: { ...base, signalId, title: "Secret advice", detail: "Secret advice" },
  });
  const alert = await prisma.alert.create({
    data: {
      ...base,
      signalId,
      userId: owner.userId,
      channel: "IN_APP",
      title: "Secret alert",
      message: "Secret alert",
    },
  });
  return { wayback: wayback.id, recommendation: recommendation.id, alert: alert.id };
}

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
