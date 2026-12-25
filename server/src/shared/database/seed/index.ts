import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "..";
import { env } from "../../../config/env";
import { hashPassword } from "../../utils/password";
import { SEED_COMPETITORS, type SeedCompetitor } from "./data";

const DEMO_ORG_ID = "seed_demo_org";
const DEMO_EMAIL = "demo@scoutveil.example";
const DAY_MS = 24 * 60 * 60 * 1000;

const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

/** Creates one demo organization with competitors and eight weeks of fake
 *  signal history, enough to build digests and threat scores against without
 *  a working scraper. Re-running replaces the demo organization and touches
 *  nothing else. */
export async function seedDemoOrganization(): Promise<void> {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed demo data with NODE_ENV=production.");
  }

  // Random unless chosen, because this may be pointed at a shared database.
  const password = process.env.SEED_PASSWORD ?? randomBytes(9).toString("base64url");
  const passwordHash = await hashPassword(password);

  await prisma.organization.deleteMany({ where: { id: DEMO_ORG_ID } });
  await prisma.organization.create({
    data: {
      id: DEMO_ORG_ID,
      name: "ScoutVeil Demo",
      plan: "PAID",
      users: {
        create: {
          email: DEMO_EMAIL,
          passwordHash,
          fullName: "Demo Founder",
          companyName: "ScoutVeil Demo",
        },
      },
    },
  });

  let signalCount = 0;
  for (const competitor of SEED_COMPETITORS) {
    signalCount += await seedCompetitor(competitor);
  }

  console.log(`Seeded ${SEED_COMPETITORS.length} competitors and ${signalCount} signals.`);
  console.log(`Sign in with ${DEMO_EMAIL} / ${password}`);
}

async function seedCompetitor(seed: SeedCompetitor): Promise<number> {
  const { id: competitorId } = await prisma.competitor.create({
    data: {
      organizationId: DEMO_ORG_ID,
      name: seed.name,
      domain: seed.domain,
      createdAt: daysAgo(60),
      // Paused so the scheduler never scans these made-up domains.
      status: "PAUSED",
    },
  });
  const owner = { competitorId, organizationId: DEMO_ORG_ID };
  const signals: Prisma.SignalCreateManyInput[] = [];

  for (const change of seed.websiteChanges) {
    const at = daysAgo(change.daysAgo);
    const path = change.pageType === "pricing" ? "/pricing" : "";
    const url = `https://${seed.domain}${path}`;
    const page = { ...owner, pageType: change.pageType, url };

    const before = await prisma.websiteSnapshot.create({
      data: {
        ...page,
        contentHash: `seed-${competitorId}-${change.daysAgo}-before`,
        rawContent: change.removed.join("\n"),
        structure: { plans: change.plansBefore ?? [] },
        scannedAt: new Date(at.getTime() - DAY_MS),
      },
    });
    const after = await prisma.websiteSnapshot.create({
      data: {
        ...page,
        contentHash: `seed-${competitorId}-${change.daysAgo}-after`,
        rawContent: change.added.join("\n"),
        structure: { plans: change.plansAfter ?? [] },
        scannedAt: at,
      },
    });
    const diff = await prisma.websiteDiff.create({
      data: {
        ...owner,
        pageType: change.pageType,
        beforeSnapshotId: before.id,
        afterSnapshotId: after.id,
        addedCount: change.added.length,
        removedCount: change.removed.length,
        lines: [
          ...change.removed.map((text) => ({ type: "removed", text })),
          ...change.added.map((text) => ({ type: "added", text })),
        ],
        createdAt: at,
      },
    });
    signals.push({
      ...owner,
      signalType: "WEBSITE",
      severity: change.severity,
      summary: change.summary,
      evidence: { pageType: change.pageType, changes: change.changes },
      sourceUrl: url,
      sourceTable: "website_diffs",
      sourceRef: diff.id,
      detectedAt: at,
    });
  }

  for (const job of seed.jobs) {
    const at = daysAgo(job.daysAgo);
    const url = `https://${seed.domain}/careers/${job.title.toLowerCase().replace(/\W+/g, "-")}`;
    const posting = await prisma.jobPosting.create({
      data: {
        ...owner,
        externalId: `page:${url}`,
        source: "careers_page",
        title: job.title,
        department: job.department,
        location: job.location,
        url,
        postedAt: at,
        scannedAt: at,
        removedAt: job.closedDaysAgo ? daysAgo(job.closedDaysAgo) : null,
      },
    });
    signals.push({
      ...owner,
      signalType: "JOB_POSTING",
      severity: "LOW",
      summary: `New ${job.department} role: ${job.title} (${job.location})`,
      evidence: { department: job.department },
      sourceUrl: url,
      sourceTable: "job_postings",
      sourceRef: posting.id,
      detectedAt: at,
    });
  }

  for (const subdomain of seed.subdomains) {
    const at = daysAgo(subdomain.daysAgo);
    const hostname = `${subdomain.label}.${seed.domain}`;
    const row = await prisma.subdomain.create({
      data: { ...owner, hostname, firstSeenAt: at, lastSeenAt: at, firstCertAt: at },
    });
    signals.push({
      ...owner,
      signalType: "SUBDOMAIN",
      severity: "MEDIUM",
      summary: `New subdomain: ${hostname}`,
      evidence: { hostname, source: "Certificate logs" },
      sourceTable: "subdomains",
      sourceRef: row.id,
      detectedAt: at,
    });
  }

  for (const record of seed.dnsChanges) {
    const at = daysAgo(record.daysAgo);
    const row = await prisma.dnsRecord.create({
      data: { ...owner, recordType: record.type, value: record.value, changedAt: at },
    });
    signals.push({
      ...owner,
      signalType: "DNS",
      severity: "LOW",
      summary: `${record.type} record added: ${record.value}`,
      evidence: { recordType: record.type, value: record.value },
      sourceTable: "dns_records",
      sourceRef: row.id,
      detectedAt: at,
    });
  }

  await prisma.signal.createMany({ data: signals });
  await prisma.threatScore.createMany({
    data: seed.threatScores.map(({ daysAgo: days, ...score }) => ({
      ...owner,
      ...score,
      computedAt: daysAgo(days),
    })),
  });
  return signals.length;
}
