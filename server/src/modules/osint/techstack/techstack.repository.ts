import type { Prisma, Signal, TechStackEntry } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { toWhere, type OsintFilter, type PageRequest } from "../osint.types";
import type { Technology } from "./techstack.types";

const withCompetitor = {
  competitor: { select: { name: true, domain: true } },
} satisfies Prisma.TechStackEntryInclude;

export const techStackRepository = {
  listCurrent(competitorId: string, source: string): Promise<TechStackEntry[]> {
    return prisma.techStackEntry.findMany({ where: { competitorId, source, removedAt: null } });
  },

  /** What the website scan last saw each page load. */
  async listResources(
    competitorId: string
  ): Promise<{ pageType: string; resources: string[]; url: string; seenAt: Date }[]> {
    const snapshots = await prisma.websiteSnapshot.findMany({
      where: { competitorId },
      orderBy: [{ pageType: "asc" }, { scannedAt: "desc" }],
      distinct: ["pageType"],
      select: { pageType: true, resources: true, url: true, lastSeenAt: true },
    });
    return snapshots.map(({ lastSeenAt, ...snapshot }) => ({ ...snapshot, seenAt: lastSeenAt }));
  },

  applyScan(
    { id: competitorId, organizationId }: ScanTarget,
    source: string,
    changes: { added: Technology[]; seen: string[]; missed: string[]; removed: string[] },
    now: Date,
    describe: (added: TechStackEntry[]) => RecordSignalInput[]
  ): Promise<Signal[]> {
    return prisma.$transaction(async (tx) => {
      const added = await tx.techStackEntry.createManyAndReturn({
        data: changes.added.map(({ name, category }) => ({
          competitorId,
          organizationId,
          technology: name,
          category,
          source,
          detectedAt: now,
        })),
      });
      await tx.techStackEntry.updateMany({
        where: { id: { in: changes.seen } },
        data: { missedScans: 0 },
      });
      await tx.techStackEntry.updateMany({
        where: { id: { in: changes.missed } },
        data: { missedScans: { increment: 1 } },
      });
      await tx.techStackEntry.updateMany({
        where: { id: { in: changes.removed } },
        data: { removedAt: now },
      });
      return changelogRepository.recordAll(tx, describe(added));
    });
  },

  async list(filter: OsintFilter, { limit, offset }: PageRequest) {
    const where = toWhere(filter);
    const [items, total] = await Promise.all([
      prisma.techStackEntry.findMany({
        where,
        orderBy: [
          { removedAt: { sort: "desc", nulls: "first" } },
          { category: "asc" },
          { technology: "asc" },
          { id: "asc" },
        ],
        take: limit,
        skip: offset,
        include: withCompetitor,
      }),
      prisma.techStackEntry.count({ where }),
    ]);
    return { items, total };
  },
};
