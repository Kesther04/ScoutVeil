import { prisma } from "../../../shared/database";
import type { CreateSnapshotInput } from "./website.types";

export const websiteRepository = {
  /**
   * Fetches the most recent snapshot for a specific competitor and page type
   */
  findLatestSnapshot(competitorId: string, pageType: string) {
    return prisma.websiteSnapshot.findFirst({
      where: { competitorId, pageType },
      orderBy: { scannedAt: "desc" },
    });
  },

  /**
   * Fetches a single snapshot by its unique ID
   */
  findById(snapshotId: string) {
    return prisma.websiteSnapshot.findUnique({
      where: { id: snapshotId },
    });
  },

  /**
   * Creates a new website snapshot entry
   */
  createSnapshot(data: CreateSnapshotInput) {
    return prisma.websiteSnapshot.create({
      data: {
        competitorId: data.competitorId,
        pageType: data.pageType,
        url: data.url,
        contentHash: data.contentHash,
        rawContent: data.rawContent,
        diffSummary: data.diffSummary ?? null,
      },
    });
  },

  /**
   * Returns recent snapshots for a competitor ordered by scan date
   */
  getSnapshotsByCompetitor(competitorId: string, limit = 20) {
    return prisma.websiteSnapshot.findMany({
      where: { competitorId },
      orderBy: { scannedAt: "desc" },
      take: limit,
    });
  },
};