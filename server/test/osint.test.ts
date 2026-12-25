import assert from "node:assert/strict";
import { after, before, beforeEach, mock, test } from "node:test";
import { osintConfig } from "../src/config/osint";
import { PublicSource, SourceError } from "../src/infrastructure/http/public-source";
import { scanProcessors } from "../src/infrastructure/jobs";
import { ScanError } from "../src/infrastructure/jobs/scan-error";
import { normalizeRecord } from "../src/modules/osint/dns/dns.monitor";
import { parseBuiltWith } from "../src/modules/osint/techstack/techstack.builtwith";
import { fingerprint } from "../src/modules/osint/techstack/techstack.fingerprint";
import { parseCapture } from "../src/modules/osint/wayback/wayback.archive";
import { compareRegistrations } from "../src/modules/osint/whois/whois.changes";
import { parseRegistration } from "../src/modules/osint/whois/whois.lookup";
import type { ScanType } from "../src/shared/constants/scanIntervals";
import { prisma } from "../src/shared/database";
import { startApp, type Session } from "./helpers";

type Reply = unknown;
/** Answers for one source, given the path and parameters. */
type Service = (path: string, params: Record<string, string>) => Reply;

let services: Record<string, Service>;
let requests: string[];
let app: Awaited<ReturnType<typeof startApp>>;
let session: Session;
let target: { id: string; organizationId: string; domain: string };

const fail = (source: string, reason: "not_found" | "unavailable" | "rate_limited"): never => {
  throw new SourceError(source, reason, "test");
};

before(async () => {
  mock.method(
    PublicSource.prototype,
    "getText",
    async function (this: PublicSource, path: string, params: Record<string, string> = {}) {
      requests.push(`${this.name} ${path}`);
      const reply = services[this.name]?.(path, params) ?? fail(this.name, "unavailable");
      return typeof reply === "string" ? reply : JSON.stringify(reply);
    }
  );
  app = await startApp();
});
beforeEach(async () => {
  services = {};
  requests = [];
  session = await app.register();
  target = await prisma.competitor.create({
    data: { organizationId: session.organizationId, domain: "rival.example", name: "Rival" },
    select: { id: true, organizationId: true, domain: true },
  });
});
after(() => app.close());

async function scan(jobName: ScanType) {
  const details = (await scanProcessors[jobName]!(target)) as Record<string, unknown>;
  const { id: competitorId, organizationId } = target;
  await prisma.scanRun.create({
    data: { competitorId, organizationId, jobName, status: "SUCCESS", details: details as object },
  });
  return details;
}
const findSignals = () =>
  prisma.signal.findMany({
    where: { competitorId: target.id },
    orderBy: [{ detectedAt: "asc" }, { summary: "asc" }],
  });
const signals = async () =>
  (await findSignals()).map(({ summary, severity }) => `${severity} ${summary}`);
const list = async (path: string, as = session) =>
  (await app.request("GET", path, as)).body.data as {
    items: Record<string, unknown>[];
    total: number;
  };

// ── DNS ────────────────────────────────────────────────────────────────────

const TYPES: Record<string, number> = {
  A: 1,
  NS: 2,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  AAAA: 28,
  CAA: 257,
};
type Zone = Record<string, string[] | "broken">;

const resolver =
  (zone: Zone): Service =>
  (_path, { type = "" }) => {
    const records = zone[type] ?? [];
    if (records === "broken") return { Status: 2 };
    return { Status: 0, Answer: records.map((data) => ({ type: TYPES[type], data })) };
  };
const useZones = (google: Zone, cloudflare = google) => {
  services["Google Public DNS"] = resolver(google);
  services["Cloudflare DNS"] = resolver(cloudflare);
};

test("both resolvers' spellings of a record come out the same", () => {
  assert.equal(normalizeRecord("TXT", '"v=spf1 " "-all"'), normalizeRecord("TXT", "v=spf1 -all"));
  assert.equal(
    normalizeRecord(
      "CAA",
      "\\# 22 00 05 69 73 73 75 65 6c 65 74 73 65 6e 63 72 79 70 74 2e 6f 72 67"
    ),
    normalizeRecord("CAA", '0 issue "letsencrypt.org"')
  );
  assert.equal(normalizeRecord("MX", "10 ASPMX.l.google.com."), "aspmx.l.google.com");
  assert.equal(normalizeRecord("A", "104.16.3.9"), "104.16.0.0/16");
  assert.equal(normalizeRecord("AAAA", "2606:4700::6810:84e5"), "2606:4700::/32");
});

test("DNS: a baseline, then moves and new tools are named", async () => {
  const zone: Zone = {
    NS: ["ann.ns.cloudflare.com."],
    MX: ["1 aspmx.l.google.com."],
    TXT: ["v=spf1 include:_spf.google.com ~all", "stripe-verification=1"],
    A: ["104.16.0.1"],
  };
  useZones(zone);
  await scan("dns-scan");
  assert.deepEqual(await signals(), []);

  useZones({
    ...zone,
    NS: ["ns-1.awsdns-01.com."],
    MX: ["0 rival-example.mail.protection.outlook.com."],
    TXT: [
      "v=spf1 include:_spf.google.com include:mail.zendesk.com ~all",
      "stripe-verification=2",
      "okta-verification=x",
    ],
    A: ["104.17.0.1"],
  });
  await scan("dns-scan");
  const expected = [
    "LOW Domain verified with Okta",
    "LOW Website moved to a new network: 104.17.0.0/16",
    "LOW Zendesk can now send email for the domain",
    "MEDIUM DNS hosting moved from Cloudflare to Amazon Web Services",
    "MEDIUM Email moved from Google Workspace to Microsoft 365",
  ];
  assert.deepEqual((await signals()).sort(), expected);

  // Back to a network it has used before
  await scan("dns-scan");
  useZones({ ...zone });
  await scan("dns-scan");
  assert.equal((await signals()).filter((line) => line.includes("new network")).length, 1);

  const { items } = await list("/osint/dns");
  assert.ok(items.some(({ type, removedAt }) => type === "NS" && removedAt !== null));
  assert.ok(items.some(({ service }) => service === "Google Workspace"));
});

test("DNS: a change only one resolver sees isn't believed", async () => {
  const zone: Zone = { NS: ["a.dnsimple.com."], MX: ["1 aspmx.l.google.com."] };
  useZones(zone);
  await scan("dns-scan");
  useZones({ ...zone, MX: [] }, zone);
  await scan("dns-scan");
  useZones({ ...zone, MX: [] }, { ...zone, MX: "broken" });
  await scan("dns-scan");
  assert.deepEqual(await signals(), []);
  assert.equal(
    await prisma.dnsRecord.count({ where: { competitorId: target.id, removedAt: null } }),
    2
  );
});

test("DNS: a type that couldn't be read has its baseline later", async () => {
  useZones({ NS: ["a.dnsimple.com."], CAA: "broken" });
  await scan("dns-scan");
  useZones({ NS: "broken", CAA: ['0 issue "digicert.com"'] });
  await scan("dns-scan");
  assert.deepEqual(await signals(), []);
  assert.equal(
    await prisma.dnsRecord.count({ where: { competitorId: target.id, removedAt: null } }),
    2
  );

  useZones({
    NS: "broken",
    MX: "broken",
    TXT: "broken",
    CAA: "broken",
    A: "broken",
    AAAA: "broken",
    CNAME: "broken",
  });
  await assert.rejects(scan("dns-scan"), (error) => error instanceof ScanError && error.retryable);
});

// ── WHOIS ──────────────────────────────────────────────────────────────────

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
const rdap = (fields: {
  registrar?: string;
  org?: string;
  expires?: string;
  status?: string[];
}) => ({
  events: [
    { eventAction: "registration", eventDate: "2012-01-01T00:00:00Z" },
    { eventAction: "expiration", eventDate: fields.expires ?? "2030-01-01T00:00:00Z" },
  ],
  status: fields.status ?? ["client transfer prohibited"],
  entities: [
    {
      roles: ["registrar"],
      vcardArray: ["vcard", [["fn", {}, "text", fields.registrar ?? "Namecheap"]]],
    },
    {
      roles: ["registrant"],
      vcardArray: [
        "vcard",
        [
          ["fn", {}, "text", "Jane Person"],
          ["email", {}, "text", "jane@rival.example"],
          ["org", {}, "text", fields.org ?? "Rival, Inc."],
        ],
      ],
    },
  ],
});

test("WHOIS: people's details and privacy placeholders are never kept", () => {
  const registration = parseRegistration(rdap({}));
  assert.equal(registration.registrantOrg, "Rival, Inc.");
  assert.doesNotMatch(JSON.stringify(registration), /jane/i);
  assert.equal(parseRegistration(rdap({ org: "REDACTED FOR PRIVACY" })).registrantOrg, null);
  assert.equal(parseRegistration({}).expiresAt, null);
});

test("WHOIS: history grows only when something changes", async () => {
  services.RDAP = () => rdap({});
  await scan("whois-scan");
  await scan("whois-scan");
  assert.deepEqual(await signals(), []);
  assert.equal((await list("/osint/whois")).total, 1);

  services.RDAP = () => rdap({ registrar: "MarkMonitor", org: "BigCorp", status: ["active"] });
  await scan("whois-scan");
  await scan("whois-scan");
  assert.deepEqual((await signals()).sort(), [
    "HIGH Domain owner changed from Rival, Inc. to BigCorp",
    "MEDIUM Domain moved from Namecheap to MarkMonitor",
    "MEDIUM Domain transfer lock removed, which usually comes before a move or a sale",
  ]);
  assert.equal((await list("/osint/whois")).total, 2);
});

test("WHOIS: spelling and missing details aren't changes", () => {
  const before = parseRegistration(rdap({ org: "Rival, Inc." }));
  assert.deepEqual(compareRegistrations(before, { ...before, registrantOrg: "RIVAL INC" }), []);
  assert.deepEqual(compareRegistrations(before, { ...before, registrar: null, status: [] }), []);
});

test("WHOIS: an expiring domain is reported once, and a renewal too", async () => {
  services.RDAP = () => rdap({ expires: inDays(9) });
  await scan("whois-scan");
  await scan("whois-scan");
  assert.equal((await signals()).length, 1);
  services.RDAP = () => rdap({ expires: inDays(370) });
  await scan("whois-scan");
  assert.match((await signals()).join("\n"), /LOW Domain renewed until/);
});

test("WHOIS: a registry that publishes nothing isn't a failure", async () => {
  services.RDAP = () => fail("RDAP", "not_found");
  assert.equal((await scan("whois-scan")).outcome, "not_available");
});

// ── Web archive ────────────────────────────────────────────────────────────

const filler = "<p>Analytics for teams who care about their customers and their time.</p>".repeat(
  4
);
const pricingPage = (price: string) =>
  `<html><body><script>var x="$1"</script><h1>Pricing</h1><h3>Pro</h3><p>${price} / month</p>
   <div id="cookie-banner">We use cookies</div>${filler}</body></html>`;

test("archive: captures are read without scripts or banners", () => {
  const page = parseCapture(pricingPage("$29"));
  assert.equal(page?.headline, "Pricing");
  assert.doesNotMatch(page?.text ?? "", /cookies|var x/);
  const badge = parseCapture(`<h3>Pro<span class="b">Popular</span></h3>${filler}`);
  assert.deepEqual(badge?.headings, ["Pro Popular"]);
  assert.equal(parseCapture('<html><body><div id="root"></div></body></html>'), null);
});

test("archive: past prices join the history on their own dates, quietly", async () => {
  const captures: Record<string, string> = {
    "20260101000000": pricingPage("$29"),
    "20260201000000": pricingPage("$29").replace("their time", "their budget"),
    "20260301000000": '<div id="root"></div>',
    "20260401000000": pricingPage("$49"),
  };
  let isLimited = true;
  services["Web archive"] = (path, { url = "" }) => {
    if (path.startsWith("/cdx")) {
      const rows = url.endsWith("/pricing") ? Object.keys(captures) : [];
      return rows.length
        ? [["timestamp", "original"], ...rows.map((t) => [t, "https://rival.example/pricing"])]
        : [];
    }
    if (isLimited && path.includes("20260401")) return fail("Web archive", "rate_limited");
    return captures[/\/web\/(\d+)id_/.exec(path)![1]!]!;
  };

  assert.equal((await scan("wayback-scan")).outcome, "limited");
  // What it wouldn't serve is still listed, with its date and link
  assert.deepEqual(
    (await list("/osint/wayback")).items.map(({ isRead }) => isRead),
    [false, true, true, true]
  );
  assert.equal(requests.filter((request) => request.includes("id_")).length, 4);

  // Goes on where it stopped
  isLimited = false;
  requests = [];
  await scan("wayback-scan");
  assert.equal(requests.filter((request) => request.includes("id_")).length, 1);
  await scan("wayback-scan");

  const [signal, ...rest] = await findSignals();
  assert.equal(rest.length, 0);
  assert.equal(signal?.summary, "Pro price changed from $29 to $49");
  assert.equal(signal?.severity, "MEDIUM");
  assert.equal(signal?.detectedAt.toISOString(), "2026-04-01T00:00:00.000Z");
  assert.equal(
    signal?.sourceUrl,
    "https://web.archive.org/web/20260401000000/https://rival.example/pricing"
  );
  const { items, total } = await list("/osint/wayback");
  assert.equal(total, 4);
  assert.deepEqual(items[0]?.plans, [{ name: "Pro", price: "$49" }]);

  // Two versions can be put side by side, skipping the one that held no text
  assert.deepEqual(
    items.map(({ canCompare }) => canCompare),
    [true, false, true, false]
  );
  const path = `/osint/wayback/${items[0]?.id}/comparison`;
  const { body } = await app.request("GET", path, session);
  assert.equal(body.data.before.capturedAt, "2026-02-01T00:00:00.000Z");
  assert.deepEqual(
    body.data.lines
      .filter(({ type }: { type: string }) => type === "added")
      .map(({ text }: { text: string }) => text)
      .slice(0, 1),
    ["$49 / month"]
  );
  const outsider = await app.register();
  assert.equal((await app.request("GET", path, outsider)).status, 404);
  const oldest = await app.request("GET", `/osint/wayback/${items[3]?.id}/comparison`, session);
  assert.equal(oldest.status, 404);
});

// ── Tech stack ─────────────────────────────────────────────────────────────

async function sawScripts(resources: string[]) {
  const { id: competitorId, organizationId } = target;
  await prisma.websiteSnapshot.deleteMany({ where: { competitorId } });
  await prisma.websiteSnapshot.create({
    data: {
      competitorId,
      organizationId,
      pageType: "homepage",
      url: "https://rival.example/",
      contentHash: "x",
      rawContent: "x",
      resources,
    },
  });
}

test("tools are recognised by what a page loads", () => {
  const names = fingerprint([
    "https://js.stripe.com/v3/",
    "https://www.googletagmanager.com/gtm.js",
    "https://rival.example/_next/static/chunks/main.js",
    "https://rival.example/app.js",
  ]).map(({ name }) => name);
  assert.deepEqual(names, ["Google Tag Manager", "Stripe", "Next.js"]);
});

test("tech stack: adds are reported at once, drops after two misses", async () => {
  const intercom = "https://widget.intercom.io/widget/abc";
  const app1 = "https://rival.example/app.js";
  // Waits for the website scan, and doesn't trust snapshots without scripts
  await assert.rejects(scan("techstack-scan"), (e) => e instanceof ScanError && e.retryable);
  await sawScripts([]);
  await assert.rejects(scan("techstack-scan"), (e) => e instanceof ScanError && e.retryable);

  await sawScripts([app1, intercom]);
  await scan("techstack-scan");
  assert.deepEqual(await signals(), []);

  await sawScripts([app1, "https://js.stripe.com/v3/"]);
  await scan("techstack-scan");
  assert.deepEqual(await signals(), ["MEDIUM Started using Stripe (payments)"]);

  await scan("techstack-scan");
  assert.deepEqual(await signals(), [
    "MEDIUM Started using Stripe (payments)",
    "LOW Stopped using Intercom (customer support)",
  ]);
  const { items } = await list("/osint/techstack");
  assert.equal(items.find(({ technology }) => technology === "Intercom")?.removedAt !== null, true);
});

test("BuiltWith: replies are read, stale entries dropped, errors explained", async () => {
  const day = 86_400_000;
  const reply = {
    Results: [
      {
        Result: {
          Paths: [
            {
              Technologies: [
                { Name: "Stripe", Tag: "payment", LastDetected: 400 * day },
                { Name: "Old CMS", Tag: "cms", LastDetected: 100 * day },
              ],
            },
          ],
        },
      },
    ],
  };
  assert.deepEqual(parseBuiltWith(reply), [{ name: "Stripe", category: "payment" }]);
  assert.throws(
    () => parseBuiltWith({ Errors: [{ Message: "API Key is incorrect" }] }),
    (error) => error instanceof SourceError && !error.retryable
  );

  osintConfig.builtWith.enabled = true;
  services.BuiltWith = () => reply;
  assert.equal((await scan("techstack-scan")).source, "BuiltWith");
  // Lookups cost money, so the next day's scan doesn't make one
  assert.equal((await scan("techstack-scan")).outcome, "skipped");
  assert.equal(requests.length, 1);
  osintConfig.builtWith.enabled = false;
});

test("another organization sees none of it", async () => {
  useZones({ NS: ["a.dnsimple.com."] });
  services.RDAP = () => rdap({});
  await Promise.all([scan("dns-scan"), scan("whois-scan")]);
  const outsider = await app.register();
  for (const path of ["/osint/dns", "/osint/whois", "/osint/wayback", "/osint/techstack"]) {
    assert.equal((await list(`${path}?competitorId=${target.id}`, outsider)).total, 0, path);
    assert.equal((await app.request("GET", path)).status, 401, path);
  }
});
