import type { Prisma, Review, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { Profiles } from "../../../shared/utils/profiles";
import { changelogRepository } from "../change-log/changelog.repository";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import type { ReviewReading } from "./review.sentiment";
import type { ReviewSource, ScrapedReview } from "./review.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const withCompetitor = { competitor: { select: { name: true } } } satisfies Prisma.ReviewInclude;
export type ReviewWithCompetitor = Prisma.ReviewGetPayload<{ include: typeof withCompetitor }>;

export type ReviewFilter = {
  organizationId: string;
  competitorId?: string | undefined;
  source?: ReviewSource | undefined;
  tone?: "positive" | "negative" | undefined;
};

export type NewReview = ScrapedReview & ReviewReading & { source: ReviewSource };

export const reviewRepository = {
  async getProfiles(competitorId: string): Promise<Profiles> {
    const { profiles } = await prisma.competitor.findUniqueOrThrow({
      where: { id: competitorId },
      select: { profiles: true },
    });
    return profiles as Profiles;
  },

  /** Whether this site turned us away lately, for any competitor. */
  async wasBlockedSince(source: ReviewSource, since: Date): Promise<boolean> {
    const run = await prisma.scanRun.findFirst({
      where: {
        jobName: "review-scan",
        startedAt: { gte: since },
        details: { path: ["sources", source], equals: "blocked" },
      },
      select: { id: true },
    });
    return run !== null;
  },

  async listKnown(
    competitorId: string
  ): Promise<{ source: string; externalId: string; reviewedAt: Date | null }[]> {
    return prisma.review.findMany({
      where: { competitorId },
      select: { source: true, externalId: true, reviewedAt: true },
    });
  },

  async add({ id: competitorId, organizationId }: ScanTarget, reviews: NewReview[]) {
    const { count } = await prisma.review.createMany({
      data: reviews.map(({ sentiment, ...review }) => ({
        ...review,
        competitorId,
        organizationId,
        sentimentScore: sentiment,
      })),
      skipDuplicates: true,
    });
    return count;
  },

  async remove(competitorId: string, source: ReviewSource, externalIds: string[]): Promise<void> {
    await prisma.review.deleteMany({
      where: { competitorId, source, externalId: { in: externalIds } },
    });
  },

  /** Trustpilot's terms ask for removed reviews to go within 28 days. Its API
   *  only shows the newest, so older texts are dropped and the scores kept. */
  async dropOldTexts(competitorId: string, source: ReviewSource): Promise<void> {
    await prisma.review.updateMany({
      where: { competitorId, source, scannedAt: { lt: new Date(Date.now() - 27 * DAY_MS) } },
      data: { title: null, content: "" },
    });
  },

  listScored(competitorId: string, sources?: string[]): Promise<Review[]> {
    return prisma.review.findMany({
      where: { competitorId, ...(sources ? { source: { in: sources } } : {}) },
    });
  },

  async hasShiftSince(competitorId: string, direction: string, since: Date): Promise<boolean> {
    const signal = await prisma.signal.findFirst({
      where: {
        competitorId,
        signalType: "REVIEW",
        detectedAt: { gte: since },
        evidence: { path: ["event"], equals: direction },
      },
      select: { id: true },
    });
    return signal !== null;
  },

  recordSignal(input: RecordSignalInput): Promise<Signal> {
    return prisma.$transaction((tx) => changelogRepository.record(tx, input));
  },

  async list(
    filter: ReviewFilter,
    page: { limit: number; offset: number }
  ): Promise<{ items: ReviewWithCompetitor[]; total: number }> {
    const where: Prisma.ReviewWhereInput = {
      organizationId: filter.organizationId,
      ...(filter.competitorId ? { competitorId: filter.competitorId } : {}),
      ...(filter.source ? { source: filter.source } : {}),
      ...(filter.tone === "positive" ? { sentimentScore: { gt: 0.2 } } : {}),
      ...(filter.tone === "negative" ? { sentimentScore: { lt: -0.2 } } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.review.findMany({
        where,
        orderBy: [{ reviewedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.review.count({ where }),
    ]);
    return { items, total };
  },

  listForSummary(organizationId: string, competitorId?: string) {
    return prisma.competitor.findMany({
      where: { organizationId, ...(competitorId ? { id: competitorId } : {}) },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        domain: true,
        profiles: true,
        reviews: {
          select: {
            source: true,
            rating: true,
            sentimentScore: true,
            themes: true,
            reviewedAt: true,
          },
        },
      },
    });
  },

  /** What the newest finished scan of each competitor said about each site. */
  async latestStatuses(competitorIds: string[]): Promise<Map<string, Record<string, unknown>>> {
    const runs = await prisma.scanRun.findMany({
      where: { competitorId: { in: competitorIds }, jobName: "review-scan", status: "SUCCESS" },
      orderBy: { startedAt: "desc" },
      distinct: ["competitorId"],
      select: { competitorId: true, details: true },
    });
    return new Map(
      runs.map(({ competitorId, details }) => [
        competitorId!,
        (details as { sources?: Record<string, unknown> } | null)?.sources ?? {},
      ])
    );
  },
};
