import type { Prisma, Signal, WebsiteSnapshot } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import type { Profiles } from "../../../shared/utils/profiles";
import { changelogRepository } from "../change-log/changelog.repository";
import type { PageChange } from "./website.differ";
import type { ScanTarget, SnapshotStructure } from "./website.types";

const withCompetitor = {
  competitor: { select: { domain: true, name: true } },
} satisfies Prisma.SignalInclude;

const snapshotFields = { select: { scannedAt: true, url: true, structure: true } };
const withSnapshots = {
  beforeSnapshot: snapshotFields,
  afterSnapshot: snapshotFields,
} satisfies Prisma.WebsiteDiffInclude;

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

  /** Text of the snapshots before the latest one, newest first. */
  async listOlderTexts(competitorId: string, pageType: WebsitePageType): Promise<string[]> {
    const snapshots = await prisma.websiteSnapshot.findMany({
      where: { competitorId, pageType },
      orderBy: { scannedAt: "desc" },
      skip: 1,
      take: 5,
      select: { rawContent: true },
    });
    return snapshots.map((snapshot) => snapshot.rawContent);
  },

  /** Keeps what's already known: the user may have corrected it. Returns
   *  whether anything was new. */
  async addProfiles(competitorId: string, found: Profiles): Promise<boolean> {
    const sites = Object.keys(found);
    if (sites.length === 0) return false;
    const updated = await prisma.$executeRaw`
      UPDATE "competitors" SET "profiles" = ${JSON.stringify(found)}::jsonb || "profiles"
      WHERE "id" = ${competitorId} AND NOT "profiles" ?& ${sites}::text[]`;
    return updated > 0;
  },

  /** Notes that a scan still found this snapshot's content. */
  async markSeen(snapshotId: string, resources: string[]): Promise<void> {
    await prisma.websiteSnapshot.updateMany({
      where: { id: snapshotId },
      data: { lastSeenAt: new Date(), resources },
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
    structure: SnapshotStructure;
    resources: string[];
    change: { previousSnapshotId: string; detected: PageChange } | null;
  }): Promise<Signal | null> {
    const { target, pageType, url, change } = data;
    const owner = { competitorId: target.id, organizationId: target.organizationId };

    return prisma.$transaction(async (tx) => {
      const snapshot = await tx.websiteSnapshot.create({
        data: {
          ...owner,
          pageType,
          url,
          contentHash: data.contentHash,
          rawContent: data.text,
          structure: data.structure,
          resources: data.resources,
        },
      });
      if (!change) return null;

      const { diff, items, summary, severity } = change.detected;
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
        evidence: { pageType, changes: items },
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

  getDiffsByIds(ids: string[], organizationId: string): Promise<DiffWithSnapshots[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return prisma.websiteDiff.findMany({
      where: { id: { in: ids }, organizationId },
      include: withSnapshots,
    });
  },
};

export type WebsiteSignal = Prisma.SignalGetPayload<{ include: typeof withCompetitor }>;
export type DiffWithSnapshots = Prisma.WebsiteDiffGetPayload<{ include: typeof withSnapshots }>;
