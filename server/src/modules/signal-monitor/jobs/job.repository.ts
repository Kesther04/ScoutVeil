import type { JobPosting, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { Department } from "../../../shared/constants/departments";
import { changelogRepository } from "../change-log/changelog.repository";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import type { JobSource, ScrapedJob } from "./job.types";

const withCompetitor = {
  competitor: { select: { name: true } },
} satisfies Prisma.JobPostingInclude;

export type JobPostingWithCompetitor = Prisma.JobPostingGetPayload<{
  include: typeof withCompetitor;
}>;

export type NewPosting = ScrapedJob & { source: JobSource; department: Department | null };

export type JobFilter = {
  organizationId: string;
  competitorId?: string | undefined;
  department?: string | undefined;
  status: "open" | "closed";
};

export const jobRepository = {
  listAll(competitorId: string): Promise<JobPosting[]> {
    return prisma.jobPosting.findMany({ where: { competitorId } });
  },

  /** Any posting, to see which board was used last. */
  async latestExternalId(competitorId: string): Promise<string | null> {
    const latest = await prisma.jobPosting.findFirst({
      where: { competitorId },
      orderBy: { lastSeenAt: "desc" },
      select: { externalId: true },
    });
    return latest?.externalId ?? null;
  },

  /** Applies one scan. The signals are written in the same transaction as the
   *  postings: a crash in between would leave openings that count as known,
   *  so their signals would never be sent. */
  applyScan(
    { id: competitorId, organizationId }: ScanTarget,
    scan: { fresh: NewPosting[]; seenIds: string[]; removedIds: string[] },
    options: { isBaseline: boolean; now: Date },
    describe: (added: JobPosting[]) => RecordSignalInput[]
  ): Promise<{ added: JobPosting[]; signals: Signal[] }> {
    const { isBaseline, now } = options;
    return prisma.$transaction(
      async (tx) => {
        const added = await tx.jobPosting.createManyAndReturn({
          data: scan.fresh.map(({ team: _team, ...posting }) => ({
            ...posting,
            competitorId,
            organizationId,
            postedAt: posting.postedAt ?? (isBaseline ? null : now),
            scannedAt: now,
            lastSeenAt: now,
          })),
          skipDuplicates: true,
        });
        // Clearing removedAt covers postings that are back up again
        await tx.jobPosting.updateMany({
          where: { id: { in: scan.seenIds } },
          data: { lastSeenAt: now, removedAt: null },
        });
        await tx.jobPosting.updateMany({
          where: { id: { in: scan.removedIds } },
          data: { removedAt: now },
        });
        const signals = isBaseline ? [] : await changelogRepository.recordAll(tx, describe(added));
        return { added, signals };
      },
      { timeout: 30_000 }
    );
  },

  /** The same opening, now listed somewhere else. */
  async move(id: string, to: Pick<NewPosting, "externalId" | "source" | "url">): Promise<void> {
    await prisma.jobPosting.update({
      where: { id },
      data: { externalId: to.externalId, source: to.source, url: to.url },
    });
  },

  async setDepartment(id: string, department: Department): Promise<void> {
    await prisma.jobPosting.updateMany({ where: { id }, data: { department } });
  },

  recordSignals(inputs: RecordSignalInput[]): Promise<Signal[]> {
    return prisma.$transaction((tx) => changelogRepository.recordAll(tx, inputs));
  },

  async hasSurgeSince(competitorId: string, department: string, since: Date): Promise<boolean> {
    const signal = await prisma.signal.findFirst({
      where: {
        competitorId,
        signalType: "JOB_POSTING",
        detectedAt: { gte: since },
        AND: [
          { evidence: { path: ["event"], equals: "surge" } },
          { evidence: { path: ["department"], equals: department } },
        ],
      },
      select: { id: true },
    });
    return signal !== null;
  },

  async list(
    filter: JobFilter,
    page: { limit: number; offset: number }
  ): Promise<{ items: JobPostingWithCompetitor[]; total: number }> {
    const where: Prisma.JobPostingWhereInput = {
      organizationId: filter.organizationId,
      removedAt: filter.status === "open" ? null : { not: null },
      ...(filter.competitorId ? { competitorId: filter.competitorId } : {}),
      ...(filter.department
        ? { department: filter.department === "Unsorted" ? null : filter.department }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.jobPosting.findMany({
        where,
        orderBy:
          filter.status === "closed"
            ? [{ removedAt: "desc" }, { id: "asc" }]
            : [{ postedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.jobPosting.count({ where }),
    ]);
    return { items, total };
  },

  listDates(organizationId: string, competitorId?: string) {
    return prisma.jobPosting.findMany({
      where: { organizationId, ...(competitorId ? { competitorId } : {}) },
      select: { department: true, postedAt: true, scannedAt: true, removedAt: true },
    });
  },
};
