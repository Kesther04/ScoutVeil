import type { Prisma, Signal, WebsiteDiff, WebsiteSnapshot } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { changelogRepository } from "../change-log/changelog.repository";
import type { PageChange } from "./website.differ";
import type { ScanTarget } from "./website.types";

const withCompetitor = {
  competitor: { select: { domain: true, name: true } },
} satisfies Prisma.SignalInclude;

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

  /** Saves a page's new content. With a change, the snapshot, its diff and
   *  the signal are committed together, so a crash can't store the new
   *  content while losing the change it revealed. */
  saveSnapshot(data: {
    target: ScanTarget;
    pageType: WebsitePageType;
    url: string;
    contentHash: string;
    text: string;
    change: { previousSnapshotId: string; detected: PageChange } | null;
  }): Promise<Signal | null> {
    const { target, pageType, url, change } = data;
    const owner = { competitorId: target.id, organizationId: target.organizationId };

    return prisma.$transaction(async (tx) => {
      const snapshot = await tx.websiteSnapshot.create({
        data: { ...owner, pageType, url, contentHash: data.contentHash, rawContent: data.text },
      });
      if (!change) return null;

      const { diff, summary, severity } = change.detected;
      const { id: diffId } = await tx.websiteDiff.create({
        data: {
          ...owner,
          pageType,
          beforeSnapshotId: change.previousSnapshotId,
          afterSnapshotId: snapshot.id,
          addedCount: diff.addedCount,
          removedCount: diff.removedCount,
          lines: diff.lines,
        },
      });
      return changelogRepository.record(tx, {
        ...owner,
        signalType: "WEBSITE",
        severity,
        summary,
        evidence: { pageType },
        sourceUrl: url,
        sourceTable: "website_diffs",
        sourceRef: diffId,
      });
    });
  },

  listChanges(filter: { organizationId: string; competitorId?: string | undefined }) {
    return prisma.signal.findMany({
      where: {
        organizationId: filter.organizationId,
        signalType: "WEBSITE",
        ...(filter.competitorId ? { competitorId: filter.competitorId } : {}),
      },
      orderBy: { detectedAt: "desc" },
      take: 100,
      include: withCompetitor,
    });
  },

  getChangeById(id: string, organizationId: string) {
    return prisma.signal.findFirst({
      where: { id, organizationId, signalType: "WEBSITE" },
      include: withCompetitor,
    });
  },

  getDiffsByIds(ids: string[], organizationId: string): Promise<WebsiteDiff[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return prisma.websiteDiff.findMany({ where: { id: { in: ids }, organizationId } });
  },

  countChangesSince(organizationId: string, since: Date): Promise<number> {
    return prisma.signal.count({
      where: { organizationId, signalType: "WEBSITE", detectedAt: { gte: since } },
    });
  },
};

export type WebsiteSignal = Prisma.SignalGetPayload<{ include: typeof withCompetitor }>;
