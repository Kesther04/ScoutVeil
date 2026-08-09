// import { websiteRepository } from "./website.repository";
// import { scrapeWebsitePage } from "./website.scraper";
// import { computeTextDiff, generateContentHash } from "./website.differ";
// import { prisma } from "../../../shared/database";
// import { AppError } from "../../../shared/utils/appError";
// import type { ScrapePageOptions } from "./website.types";

// export const websiteService = {
//   async scanAndDiffPage(options: ScrapePageOptions) {
//     const { competitorId, url, pageType } = options;

//     const rawContent = await scrapeWebsitePage(url);
//     const contentHash = generateContentHash(rawContent);

//     const latestSnapshot = await websiteRepository.findLatestSnapshot(
//       competitorId,
//       pageType
//     );

//     let diffSummary: string | null = null;
//     let isChanged = false;

//     if (latestSnapshot) {
//       if (latestSnapshot.contentHash === contentHash) {
//         return latestSnapshot; // No changes detected
//       }

//       const diffResult = computeTextDiff(latestSnapshot.rawContent, rawContent);
//       diffSummary = diffResult.diffSummary;
//       isChanged = diffResult.hasChanges;
//     }

//     const newSnapshot = await websiteRepository.createSnapshot({
//       competitorId,
//       pageType,
//       url,
//       contentHash,
//       rawContent,
//       diffSummary,
//     });

//     if (isChanged && diffSummary) {
//       await prisma.changeLog.create({
//         data: {
//           competitorId,
//           signalType: "WEBSITE",
//           summary: `Website update on ${pageType} page (${url})`,
//           sourceRef: newSnapshot.id,
//         },
//       });
//     }

//     return newSnapshot;
//   },

//   /**
//    * Fetches snapshots strictly scoped to the authenticated user's competitor
//    */
//   async getCompetitorSnapshots(competitorId: string, userId: string) {
//     // Validate that the competitor belongs to the authenticated user
//     const competitor = await prisma.competitor.findFirst({
//       where: { id: competitorId, userId },
//     });

//     if (!competitor) {
//       throw new AppError("Competitor not found or access denied", 404);
//     }

//     return websiteRepository.getSnapshotsByCompetitor(competitorId);
//   },
// };

// src/modules/signal-monitor/website/website.service.ts
import { websiteRepository } from "./website.repository";
import { scrapePage } from "./website.scraper";
import { compareSnapshot, hashContent } from "./website.differ";
import { buildPageUrls, type WebsitePageType } from "../../../shared/utils/domainParser";
import { logger } from "../../../shared/utils/logger";
import { AppError } from "../../../shared/utils/appError";
import type {
  ListWebsiteChangesFilter,
  ScanPageResult,
  StoredDiff,
  WebsiteChangeDTO,
} from "./website.types";

type CompetitorLike = { id: string; domain: string };

const PAGE_TYPES: WebsitePageType[] = ["homepage", "pricing"];

export const websiteService = {
  /** Scrapes homepage + pricing for one competitor, diffs each against
   *  its last snapshot, and writes a ChangeLog entry for anything that
   *  actually changed. Called both by the daily cron job and once,
   *  fire-and-forget, right after a competitor is added (so the user
   *  gets a baseline immediately instead of waiting for tomorrow). */
  async scanCompetitor(competitor: CompetitorLike): Promise<ScanPageResult[]> {
    const urls = buildPageUrls(competitor.domain);
    const results: ScanPageResult[] = [];

    for (const pageType of PAGE_TYPES) {
      const url = urls[pageType];
      const scraped = await scrapePage(pageType, url);

      if (!scraped) {
        results.push({ pageType, changed: false, isFirstSnapshot: false });
        continue;
      }

      const previous = await websiteRepository.getLatestSnapshot(
        competitor.id,
        pageType
      );
      const isFirstSnapshot = !previous;

      const comparison = compareSnapshot(
        pageType,
        previous?.rawContent ?? null,
        scraped.textContent
      );

      const snapshot = await websiteRepository.createSnapshot({
        competitorId: competitor.id,
        pageType,
        url,
        contentHash: hashContent(scraped.textContent),
        rawContent: scraped.textContent,
        diffSummary: comparison.diff ? JSON.stringify(comparison.diff) : null,
      });

      if (comparison.changed && comparison.summary) {
        await websiteRepository.createChangeLog({
          competitorId: competitor.id,
          summary: comparison.summary,
          sourceRef: snapshot.id,
        });
      }

      results.push({
        pageType,
        changed: comparison.changed,
        isFirstSnapshot,
      });
    }

    return results;
  },

  async listWebsiteChanges(
    filter: ListWebsiteChangesFilter,
    userId: string
  ): Promise<WebsiteChangeDTO[]> {
    const changeLogs = await websiteRepository.listChanges({
      competitorId: filter.competitorId,
      userId
    });

    const snapshots = await websiteRepository.getSnapshotsByIds(
      changeLogs.map((log) => log.sourceRef).filter((ref): ref is string => Boolean(ref))
    );
    const snapshotById = new Map(snapshots.map((s) => [s.id, s]));

    return changeLogs.map((log) => toWebsiteChangeDTO(log, snapshotById.get(log.sourceRef ?? "")));
  },

  async getWebsiteChangeById(id: string, userId: string): Promise<WebsiteChangeDTO> {
    const log = await websiteRepository.getChangeById(id, userId);
    if (!log) {
      throw new AppError("Change not found.", 404);
    }
    const snapshot = log.sourceRef
      ? await websiteRepository.getSnapshotById(log.sourceRef)
      : null;

    return toWebsiteChangeDTO(log, snapshot ?? undefined);
  },
};

function toWebsiteChangeDTO(
  log: {
    id: string;
    competitorId: string;
    summary: string;
    createdAt: Date;
    competitor: { domain: string; name: string | null };
  },
  snapshot?: { pageType: string; diffSummary: string | null } | null
): WebsiteChangeDTO {
  const diff: StoredDiff | null = snapshot?.diffSummary
    ? JSON.parse(snapshot.diffSummary)
    : null;

  return {
    id: log.id,
    competitorId: log.competitorId,
    competitorDomain: log.competitor.domain,
    competitorName: log.competitor.name,
    pageType: (snapshot?.pageType as "homepage" | "pricing") ?? "homepage",
    detectedAt: log.createdAt.toISOString(),
    summary: log.summary,
    diffAddedCount: diff?.addedCount ?? 0,
    diffRemovedCount: diff?.removedCount ?? 0,
    diffLines: diff?.lines ?? [],
    beforeSnapshotUrl: null,
    afterSnapshotUrl: null,
  };
}
