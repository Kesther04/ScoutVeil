// import { prisma } from "../../../shared/database";
// import type { CreateSnapshotInput } from "./website.types";

// export const websiteRepository = {
//   /**
//    * Fetches the most recent snapshot for a specific competitor and page type
//    */
//   findLatestSnapshot(competitorId: string, pageType: string) {
//     return prisma.websiteSnapshot.findFirst({
//       where: { competitorId, pageType },
//       orderBy: { scannedAt: "desc" },
//     });
//   },

//   /**
//    * Fetches a single snapshot by its unique ID
//    */
//   findById(snapshotId: string) {
//     return prisma.websiteSnapshot.findUnique({
//       where: { id: snapshotId },
//     });
//   },

//   /**
//    * Creates a new website snapshot entry
//    */
//   createSnapshot(data: CreateSnapshotInput) {
//     return prisma.websiteSnapshot.create({
//       data: {
//         competitorId: data.competitorId,
//         pageType: data.pageType,
//         url: data.url,
//         contentHash: data.contentHash,
//         rawContent: data.rawContent,
//         diffSummary: data.diffSummary ?? null,
//       },
//     });
//   },

//   /**
//    * Returns recent snapshots for a competitor ordered by scan date
//    */
//   getSnapshotsByCompetitor(competitorId: string, limit = 20) {
//     return prisma.websiteSnapshot.findMany({
//       where: { competitorId },
//       orderBy: { scannedAt: "desc" },
//       take: limit,
//     });
//   },
// };

// src/modules/signal-monitor/website/website.repository.ts
import { Prisma } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { WebsitePageType } from "../../../shared/utils/domainParser";

type WebsiteSnapshot = Prisma.WebsiteSnapshotGetPayload<{}>;
type ChangeLog = Prisma.ChangeLogGetPayload<{}>;

export const websiteRepository = {
  getLatestSnapshot(
    competitorId: string,
    pageType: WebsitePageType
  ): Promise<WebsiteSnapshot | null> {
    return prisma.websiteSnapshot.findFirst({
      where: { competitorId, pageType },
      orderBy: { scannedAt: "desc" },
    });
  },

  createSnapshot(data: {
    competitorId: string;
    pageType: WebsitePageType;
    url: string;
    contentHash: string;
    rawContent: string;
    diffSummary: string | null;
  }): Promise<WebsiteSnapshot> {
    return prisma.websiteSnapshot.create({ data });
  },

  createChangeLog(data: {
    competitorId: string;
    summary: string;
    sourceRef: string;
  }): Promise<ChangeLog> {
    return prisma.changeLog.create({
      data: {
        competitorId: data.competitorId,
        signalType: "WEBSITE",
        summary: data.summary,
        sourceRef: data.sourceRef,
      },
    });
  },

  async listChanges(filter: { competitorId?: string | undefined; userId: string }) {
    return prisma.changeLog.findMany({
      where: {
        signalType: "WEBSITE",
        ...(filter.competitorId ? { competitorId: filter.competitorId } : {}),
        competitor: { userId: filter.userId },
      },
      orderBy: { createdAt: "desc" },
      include: { competitor: { select: { domain: true, name: true } } },
    });
  },

  getChangeById(id: string, userId: string) {
    return prisma.changeLog.findFirst({
      where: { id, signalType: "WEBSITE", competitor: { userId } },
      include: { competitor: { select: { domain: true, name: true } } },
    });
  },

  getSnapshotsByIds(ids: string[]): Promise<WebsiteSnapshot[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return prisma.websiteSnapshot.findMany({ where: { id: { in: ids } } });
  },

  getSnapshotById(id: string): Promise<WebsiteSnapshot | null> {
    return prisma.websiteSnapshot.findUnique({ where: { id } });
  },

  countChangesSince(userId: string, since: Date): Promise<number> {
    return prisma.changeLog.count({
      where: {
        signalType: "WEBSITE",
        createdAt: { gte: since },
        competitor: { userId },
      },
    });
  },
};
