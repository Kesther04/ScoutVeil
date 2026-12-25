import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "..";
import { env } from "../../../config/env";
import { alertService } from "../../../modules/ai-interpretation/alerts/alert.service";
import {
  digestService,
  lastWeek,
  periodUntil,
} from "../../../modules/ai-interpretation/digest/digest.service";
import { threatScoreService } from "../../../modules/ai-interpretation/threat-score/threatscore.service";
import { readByKeywords } from "../../../modules/signal-monitor/reviews/review.sentiment";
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
  await prisma.scanRun.deleteMany({ where: { organizationId: DEMO_ORG_ID } });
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
          // Nobody reads mail at the demo address
          alertPreference: { create: { email: false, weeklyDigest: false } },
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
      profiles: seed.profiles,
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
      summary: record.summary,
      evidence: { recordType: record.type, added: [record.value], source: "Public DNS" },
      sourceTable: "dns_records",
      sourceRef: row.id,
      detectedAt: at,
    });
  }

  for (const [index, review] of seed.reviews.entries()) {
    const { daysAgo: days, ...fields } = review;
    const { sentiment, themes } = readByKeywords(review);
    await prisma.review.create({
      data: {
        ...owner,
        ...fields,
        externalId: `seed${index}`,
        url: seed.profiles[review.source as "g2" | "capterra"] ?? null,
        sentimentScore: sentiment,
        themes,
        reviewedAt: daysAgo(days),
      },
    });
  }
  if (seed.reviews.length > 0) {
    await prisma.scanRun.create({
      data: {
        ...owner,
        jobName: "review-scan",
        status: "SUCCESS",
        startedAt: daysAgo(1),
        finishedAt: daysAgo(1),
        details: {
          outcome: "read",
          sources: { g2: "read", capterra: seed.profiles.capterra ? "read" : "no_profile" },
        },
      },
    });
  }
  for (const shift of seed.reviewShifts) {
    signals.push({
      ...owner,
      signalType: "REVIEW",
      severity: "HIGH",
      summary: shift.summary,
      evidence: { event: shift.event, themes: shift.themes.map((theme) => ({ theme, count: 2 })) },
      sourceUrl: seed.profiles.g2 ?? null,
      sourceTable: "reviews",
      detectedAt: daysAgo(shift.daysAgo),
    });
  }

  for (const [index, { daysAgo: days, ...post }] of seed.posts.entries()) {
    await prisma.socialPost.create({
      data: {
        ...owner,
        ...post,
        externalId: `seed${index}`,
        url: `${seed.profiles.bluesky}/post/seed${index}`,
        reposts: Math.round(post.likes / 6),
        postedAt: daysAgo(days),
      },
    });
  }
  if (seed.posts.length > 0) {
    await prisma.scanRun.create({
      data: {
        ...owner,
        jobName: "social-scan",
        status: "SUCCESS",
        startedAt: daysAgo(1),
        finishedAt: daysAgo(1),
        details: { outcome: "read", sources: { bluesky: "read" } },
      },
    });
  }
  for (const { daysAgo: days, examples, ...shift } of seed.narrativeShifts) {
    signals.push({
      ...owner,
      signalType: "SOCIAL",
      severity: "HIGH",
      summary: `Messaging has shifted towards ${shift.theme}: ${Math.round(shift.after * 100)}% of what they say in public, up from ${Math.round(shift.before * 100)}%`,
      evidence: {
        event: "narrative_shift",
        ...shift,
        examples: examples.map((text) => ({ text, url: `https://${seed.domain}` })),
      },
      sourceUrl: `https://${seed.domain}`,
      detectedAt: daysAgo(days),
    });
  }
  for (const [index, { daysAgo: days, publisher = seed.domain, ...item }] of seed.news.entries()) {
    const at = daysAgo(days);
    const url = `https://${publisher}/news/${index + 1}`;
    const row = await prisma.companySignal.create({
      data: {
        ...owner,
        ...item,
        publisher,
        externalId: `seed${index}`,
        sourceUrl: url,
        occurredAt: at,
      },
    });
    if (item.type === "press") continue;
    signals.push({
      ...owner,
      signalType: "COMPANY",
      severity: item.type === "funding" ? "HIGH" : "MEDIUM",
      summary: `${item.type === "funding" ? "Funding or deal" : "Leadership change"}: ${item.title}`,
      evidence: { event: item.type, title: item.title, source: publisher },
      sourceUrl: url,
      sourceTable: "company_signals",
      sourceRef: row.id,
      detectedAt: at,
    });
  }

  await seedPublicRecords(seed, owner);
  await prisma.signal.createMany({ data: signals });
  for (const weeksAgo of [2, 1, 0]) {
    await digestService.generate(
      { id: competitorId, organizationId: DEMO_ORG_ID, name: seed.name, createdAt: daysAgo(60) },
      periodUntil(new Date(lastWeek().end.getTime() - weeksAgo * 7 * DAY_MS)),
      { useAi: false }
    );
  }
  await alertService.handleFindings(competitorId, { useAi: false });
  // As if people had been told when it happened, and read what's older
  await prisma.$executeRaw`
    UPDATE recommendations r SET "createdAt" = s."detectedAt", actioned = s."detectedAt" < ${daysAgo(10)}
    FROM signals s WHERE s.id = r."signalId" AND r."competitorId" = ${competitorId}`;
  await prisma.$executeRaw`
    UPDATE alerts a SET "createdAt" = s."detectedAt", read = s."detectedAt" < ${daysAgo(5)}
    FROM signals s WHERE s.id = a."signalId" AND a."competitorId" = ${competitorId}`;
  // The real scorer, as it would have run every few days
  for (let days = 42; days >= 0; days -= 3) {
    await threatScoreService.recalculate(competitorId, daysAgo(days));
  }
  return signals.length;
}

/** What the OSINT page shows besides subdomains and DNS. */
async function seedPublicRecords(
  seed: SeedCompetitor,
  owner: { competitorId: string; organizationId: string }
): Promise<void> {
  await prisma.sslCertificate.createMany({
    data: seed.certificates.map(({ issuedDaysAgo, validDays, names, issuer }, index) => {
      const dnsNames = names.map((name) => name.replace("{domain}", seed.domain));
      return {
        ...owner,
        serialNumber: `seed${index}`,
        issuer,
        subject: dnsNames[0]!,
        dnsNames,
        issuedAt: daysAgo(issuedDaysAgo),
        expiresAt: daysAgo(issuedDaysAgo - validDays),
        detectedAt: daysAgo(Math.min(issuedDaysAgo, 60)),
      };
    }),
  });
  await prisma.whoisRecord.createMany({
    data: seed.registrations.map(({ daysAgo: days, registrar, expiresInDays }) => ({
      ...owner,
      registrar,
      registrantOrg: `${seed.name}, Inc.`,
      expiresAt: daysAgo(-expiresInDays),
      rawData: {
        registeredAt: daysAgo(1_600).toISOString(),
        status: ["client transfer prohibited"],
      },
      recordedAt: daysAgo(days),
      checkedAt: daysAgo(1),
    })),
  });
  await prisma.techStackEntry.createMany({
    data: seed.tools.map((tool) => ({
      ...owner,
      technology: tool.name,
      category: tool.category,
      detectedAt: daysAgo(tool.daysAgo),
      removedAt: tool.removedDaysAgo ? daysAgo(tool.removedDaysAgo) : null,
    })),
  });
  await prisma.waybackSnapshot.createMany({
    data: seed.archive.map(({ daysAgo: days, plans, changeSummary }) => {
      const capturedAt = daysAgo(days);
      const timestamp = capturedAt.toISOString().replace(/\D/g, "").slice(0, 14);
      return {
        ...owner,
        pageType: "pricing",
        snapshotUrl: `https://web.archive.org/web/${timestamp}/https://${seed.domain}/pricing`,
        capturedAt,
        readAt: daysAgo(59),
        rawContent: [
          "Pricing",
          ...plans.flatMap(({ name, price }) => [name, `${price} / month`]),
        ].join("\n"),
        structure: { headline: "Pricing", headings: [], plans },
        diffSummary: changeSummary ?? null,
      };
    }),
  });
}
