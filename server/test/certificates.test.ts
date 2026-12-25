import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { PublicSource, SourceError } from "../src/infrastructure/http/public-source";
import { scanProcessors } from "../src/infrastructure/jobs";
import { ScanError } from "../src/infrastructure/jobs/scan-error";
import { findNewIssuers, findUnrenewed } from "../src/modules/osint/ssl/ssl.certmonitor";
import {
  forgetRecentCertificates,
  readOrganization,
} from "../src/modules/osint/subdomains/subdomain.certstream";
import {
  collectHosts,
  generatedPattern,
  readHint,
} from "../src/modules/osint/subdomains/subdomain.hosts";
import type { ScanType } from "../src/shared/constants/scanIntervals";
import { prisma } from "../src/shared/database";
import certificates from "./fixtures/certificates.json";
import { startApp, type Session } from "./helpers";

const DOMAIN = "rival.example";
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString();

type Logged = { names: string[]; from?: number; to?: number; issuer?: string };

/** What the logs hold, oldest first, and which services answer. */
let logged: Logged[];
let certSpotterIsUp: boolean;
let crtShRows: unknown[] | null;
let requests: { source: string; after: string | undefined }[];

let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let target: { id: string; organizationId: string; domain: string };

before(async () => {
  mock.method(
    PublicSource.prototype,
    "getText",
    async function (this: PublicSource, _path: string, params: Record<string, string>) {
      requests.push({ source: this.name, after: params.after });
      if (this.name === "crt.sh") {
        if (!crtShRows) throw new SourceError("crt.sh", "unavailable", "HTTP 502");
        return JSON.stringify(crtShRows);
      }
      if (!certSpotterIsUp) throw new SourceError("Cert Spotter", "rate_limited", "HTTP 429");
      return JSON.stringify(
        logged
          .map(({ names, from = -10, to = 80, issuer = "Let's Encrypt" }, index) => ({
            id: String(index + 1),
            dns_names: names,
            issuer: { friendly_name: `${issuer} Services`, name: `C=US, O=${issuer}` },
            not_before: day(from),
            not_after: day(to),
            cert: { data: certificates[index] },
          }))
          .slice(Number(params.after ?? 0))
      );
    }
  );
  app = await startApp();
});
beforeEach(async () => {
  logged = [];
  certSpotterIsUp = true;
  crtShRows = null;
  requests = [];
  forgetRecentCertificates();
  session = await app.register();
  const { organizationId } = session;
  target = await prisma.competitor.create({
    data: { organizationId, domain: DOMAIN, name: "Rival" },
    select: { id: true, organizationId: true, domain: true },
  });
});
after(() => app.close());

/** Runs a scan and records it, as the queue does. */
async function scan(jobName: ScanType) {
  forgetRecentCertificates();
  const details = (await scanProcessors[jobName]!(target)) as { outcome: string; added: number };
  await prisma.scanRun.create({
    data: {
      competitorId: target.id,
      organizationId: target.organizationId,
      jobName,
      status: "SUCCESS",
      details,
    },
  });
  return details;
}
const signals = async () =>
  (
    await prisma.signal.findMany({
      where: { competitorId: target.id },
      orderBy: { summary: "asc" },
    })
  ).map(({ summary, severity }) => `${severity} ${summary}`);

test("hosts are read from certificate names, and nothing else is", () => {
  const issuedAt = new Date("2026-01-01");
  const later = new Date("2026-05-01");
  const base = { serialNumber: "1", issuer: null, commonName: null };
  const names = [
    "*.eu.rival.example",
    "API.rival.example",
    "rival.example",
    "www.rival.example",
    "notrival.example",
    "admin@rival.example",
    "rival.example.evil.test",
  ];
  const hosts = collectHosts(DOMAIN, [
    { ...base, names, issuedAt: later, expiresAt: new Date("2026-06-01") },
    { ...base, names: ["api.rival.example"], issuedAt, expiresAt: later },
  ]);
  assert.deepEqual(hosts.map(({ hostname }) => hostname).sort(), [
    "api.rival.example",
    "eu.rival.example",
  ]);
  const api = hosts.find(({ hostname }) => hostname.startsWith("api"));
  assert.deepEqual(api?.firstCertAt, issuedAt);
  assert.deepEqual(api?.certExpiresAt, new Date("2026-06-01"));
});

test("hostnames hint at what they're for", () => {
  const meaning = (label: string) => readHint(`${label}.${DOMAIN}`, DOMAIN)?.meaning ?? null;
  assert.equal(meaning("sso"), "single sign-on");
  assert.equal(meaning("eu-west-1"), "a regional deployment");
  assert.equal(meaning("sso.staging"), "a test environment");
  assert.equal(meaning("claims"), null);
  assert.equal(meaning("maintenance"), null);
});

test("machine-made names share a pattern, ordinary ones have none", () => {
  assert.equal(generatedPattern("pr-12.rival.example"), generatedPattern("pr-9.rival.example"));
  assert.equal(
    generatedPattern("a1b2c3d4e5.rival.example"),
    generatedPattern("0f9e8d7c6b.rival.example")
  );
  assert.equal(generatedPattern("dashboard.rival.example"), null);
});

test("issuer names with commas are read whole", () => {
  assert.equal(readOrganization('C=US, O="Cloudflare, Inc.", CN=X'), "Cloudflare, Inc.");
  assert.equal(readOrganization("C=US, O=Let's Encrypt, CN=R12"), "Let's Encrypt");
  assert.equal(readOrganization("CN=Nobody"), null);
});

test("the first scan is a baseline, then new hosts become signals", async () => {
  logged = [{ names: ["app.rival.example", "*.pr-1.rival.example"] }];
  assert.equal((await scan("subdomain-scan")).added, 2);
  assert.deepEqual(await signals(), []);

  logged.push(
    { names: ["sso.rival.example", "app.rival.example"] },
    { names: ["blue.rival.example"] },
    { names: ["pr-2.rival.example"] },
    { names: ["ancient.rival.example"], from: -300 }
  );
  assert.equal((await scan("subdomain-scan")).added, 4);
  assert.deepEqual(await signals(), [
    "LOW New subdomain: blue.rival.example",
    "MEDIUM New subdomain: sso.rival.example, which looks like single sign-on",
  ]);
  // The second scan went on from where the first stopped
  assert.deepEqual(
    requests.map(({ after }) => after),
    [undefined, "1"]
  );

  assert.equal((await scan("subdomain-scan")).added, 0);
  assert.equal((await signals()).length, 2);

  const { body } = await app.request("GET", "/osint/subdomains?onlyNew=true", session);
  assert.equal(body.data.total, 4);
  assert.equal(body.data.newCount, 4);
  const all = await app.request("GET", `/osint/subdomains?competitorId=${target.id}`, session);
  assert.equal(all.body.data.total, 6);
  assert.equal(
    all.body.data.items.find((item: { hostname: string }) => item.hostname.startsWith("app")).isNew,
    false
  );
});

test("many new hosts at once become one signal", async () => {
  await scan("subdomain-scan");
  const names = [..."abcdefghijkl"].map((letter) => `host${letter}.rival.example`);
  logged = [{ names: [...names, "enterprise.rival.example"] }];
  await scan("subdomain-scan");
  const [only, ...rest] = await signals();
  assert.match(only ?? "", /^MEDIUM 13 new subdomains, including enterprise\.rival\.example/);
  assert.equal(rest.length, 0);
});

test("a host goes inactive when its last certificate expires", async () => {
  logged = [{ names: ["old.rival.example"] }];
  await scan("subdomain-scan");
  await prisma.subdomain.updateMany({
    where: { competitorId: target.id },
    data: { certExpiresAt: new Date(Date.now() - 1000) },
  });
  await scan("subdomain-scan");
  const { body } = await app.request("GET", "/osint/subdomains", session);
  assert.equal(body.data.items[0].isActive, false);

  logged.push({ names: ["old.rival.example"] });
  await scan("subdomain-scan");
  assert.deepEqual(await signals(), []);
  assert.equal(
    (await prisma.subdomain.findFirst({ where: { competitorId: target.id } }))?.active,
    true
  );
});

test("crt.sh stands in, and its empty answer isn't taken for a baseline", async () => {
  certSpotterIsUp = false;
  crtShRows = [];
  assert.equal((await scan("subdomain-scan")).outcome, "partial");

  const row = (name: string, serial: string) => ({
    issuer_name: "C=US, O=Let's Encrypt, CN=R12",
    common_name: name,
    name_value: `${name}\nadmin@rival.example`,
    not_before: day(-5).slice(0, 19),
    not_after: day(80).slice(0, 19),
    serial_number: serial,
  });
  crtShRows = [row("app.rival.example", "0A")];
  assert.equal((await scan("subdomain-scan")).outcome, "read");
  assert.deepEqual(await signals(), []);

  // The fuller source's first read finds more that was there all along
  certSpotterIsUp = true;
  logged = [{ names: ["app.rival.example"] }, { names: ["cdn.rival.example"] }];
  await scan("subdomain-scan");
  assert.deepEqual(await signals(), []);

  certSpotterIsUp = false;
  crtShRows.push(row("ai.rival.example", "0B"));
  await scan("subdomain-scan");
  assert.deepEqual(await signals(), [
    "MEDIUM New subdomain: ai.rival.example, which looks like an AI product",
  ]);
});

test("a scan with no working source is retried", async () => {
  certSpotterIsUp = false;
  await assert.rejects(scan("subdomain-scan"), (error) => {
    assert.ok(error instanceof ScanError);
    return error.retryable;
  });
});

test("the subdomain and certificate scans share one search", async () => {
  logged = [{ names: ["app.rival.example"] }];
  await Promise.all([
    scanProcessors["subdomain-scan"]!(target),
    scanProcessors["ssl-scan"]!(target),
  ]);
  assert.equal(requests.length, 1);
});

test("new issuers and missed renewals become signals, renewals don't", async () => {
  logged = [{ names: [DOMAIN, "www.rival.example"], from: -84, to: 6 }];
  await scan("ssl-scan");
  assert.deepEqual(await signals(), []);

  logged.push({ names: ["shop.rival.example"], issuer: "DigiCert" });
  await scan("ssl-scan");
  const expiry = day(6).slice(0, 10);
  const expected = [
    "LOW First certificate from DigiCert, for shop.rival.example",
    `MEDIUM The certificate for rival.example expires on ${expiry} and no new one has been issued`,
  ];
  assert.deepEqual(await signals(), expected);

  logged.push({ names: [DOMAIN] });
  await scan("ssl-scan");
  await scan("ssl-scan");
  assert.deepEqual(await signals(), expected);

  const { body } = await app.request("GET", "/osint/ssl", session);
  assert.equal(body.data.total, 3);
  assert.deepEqual(body.data.items.map(({ status }: { status: string }) => status).sort(), [
    "expiring",
    "valid",
    "valid",
  ]);
});

test("certificate rules on their own", () => {
  const now = new Date();
  const cert = (id: string, dnsNames: string[], days: number) => ({
    id,
    dnsNames,
    expiresAt: new Date(now.getTime() + days * 86_400_000),
  });
  assert.equal(findUnrenewed(DOMAIN, [cert("a", [DOMAIN], 3)], now)?.id, "a");
  assert.equal(findUnrenewed(DOMAIN, [cert("a", [DOMAIN], 3), cert("b", [DOMAIN], 60)], now), null);
  // Long gone, so probably replaced by one we can't see
  assert.equal(findUnrenewed(DOMAIN, [cert("a", [DOMAIN], -3)], now), null);
  assert.equal(findNewIssuers([{ issuer: "A" }], [{ issuer: "A" }, { issuer: null }]).size, 0);
});

test("another organization sees none of it", async () => {
  logged = [{ names: ["app.rival.example"] }];
  await Promise.all([scan("subdomain-scan"), scan("ssl-scan")]);
  const outsider = await app.register();
  for (const path of ["/osint/subdomains", "/osint/ssl"]) {
    const { body } = await app.request("GET", `${path}?competitorId=${target.id}`, outsider);
    assert.equal(body.data.total, 0, path);
    assert.equal((await app.request("GET", path)).status, 401, path);
  }
});
