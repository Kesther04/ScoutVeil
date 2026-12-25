import type { Prisma, WaybackSnapshot } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { PageChange } from "../../signal-monitor/website/website.differ";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { toWhere, type OsintFilter, type PageRequest } from "../osint.types";
import type { ArchivedPageType, Capture, CaptureStructure } from "./wayback.types";

const withCompetitor = {
  competitor: { select: { name: true } },
} satisfies Prisma.WaybackSnapshotInclude;

export const waybackRepository = {
  listAll(competitorId: string, pageType: ArchivedPageType): Promise<WaybackSnapshot[]> {
    return prisma.waybackSnapshot.findMany({
      where: { competitorId, pageType },
      orderBy: { capturedAt: "asc" },
    });
  },

  /** Our own first look at a page. From then on, the website scan covers it. */
  firstOwnSnapshot(competitorId: string, pageType: ArchivedPageType) {
    return prisma.websiteSnapshot.findFirst({
      where: { competitorId, pageType },
      orderBy: { scannedAt: "asc" },
      select: { url: true, scannedAt: true },
    });
  },

  async addCaptures(
    { id: competitorId, organizationId }: ScanTarget,
    pageType: ArchivedPageType,
    captures: Capture[]
  ): Promise<number> {
    const { count } = await prisma.waybackSnapshot.createMany({
      data: captures.map(({ url, capturedAt }) => ({
        competitorId,
        organizationId,
        pageType,
        snapshotUrl: url,
        capturedAt,
      })),
      skipDuplicates: true,
    });
    return count;
  },

  saveContent(
    snapshot: WaybackSnapshot,
    content: { text: string; structure: CaptureStructure } | null,
    change: PageChange | null
  ): Promise<WaybackSnapshot> {
    const { id, competitorId, organizationId, pageType, snapshotUrl, capturedAt } = snapshot;
    return prisma.$transaction(async (tx) => {
      if (change) {
        await changelogRepository.record(tx, {
          competitorId,
          organizationId,
          signalType: "WAYBACK",
          // Old news, however big it was then
          severity: change.severity === "LOW" ? "LOW" : "MEDIUM",
          summary: change.summary,
          evidence: { pageType, changes: change.items },
          sourceLabel: "Web archive",
          sourceUrl: snapshotUrl,
          sourceTable: "wayback_snapshots",
          sourceRef: id,
          // Dated by the capture, so it takes its place in the history
          detectedAt: capturedAt,
        });
      }
      return tx.waybackSnapshot.update({
        where: { id },
        data: {
          readAt: new Date(),
          rawContent: content?.text ?? null,
          ...(content ? { structure: content.structure } : {}),
          diffSummary: change?.summary ?? null,
        },
      });
    });
  },

  /** A capture that was read, and the readable one before it. */
  async findPair(
    id: string,
    organizationId: string
  ): Promise<{ before: WaybackSnapshot; after: WaybackSnapshot } | null> {
    const readable = { organizationId, rawContent: { not: null } };
    const after = await prisma.waybackSnapshot.findFirst({ where: { id, ...readable } });
    if (!after) return null;
    const { competitorId, pageType, capturedAt } = after;
    const before = await prisma.waybackSnapshot.findFirst({
      where: { ...readable, competitorId, pageType, capturedAt: { lt: capturedAt } },
      orderBy: { capturedAt: "desc" },
    });
    return before && { before, after };
  },

  /** The oldest readable capture of each page: the ones with nothing before. */
  async firstReadableIds(filter: OsintFilter): Promise<Set<string>> {
    const rows = await prisma.waybackSnapshot.findMany({
      where: { ...toWhere(filter), rawContent: { not: null } },
      orderBy: [{ competitorId: "asc" }, { pageType: "asc" }, { capturedAt: "asc" }],
      distinct: ["competitorId", "pageType"],
      select: { id: true },
    });
    return new Set(rows.map(({ id }) => id));
  },

  async list(filter: OsintFilter, { limit, offset }: PageRequest) {
    const where = toWhere(filter);
    const [items, total] = await Promise.all([
      prisma.waybackSnapshot.findMany({
        where,
        orderBy: [{ capturedAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: offset,
        omit: { rawContent: true },
        include: withCompetitor,
      }),
      prisma.waybackSnapshot.count({ where }),
    ]);
    return { items, total };
  },
};
