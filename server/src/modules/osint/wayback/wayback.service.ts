import { setTimeout as sleep } from "timers/promises";
import type { WaybackSnapshot } from "@prisma/client";
import { osintConfig } from "../../../config/osint";
import { SourceError } from "../../../infrastructure/http/public-source";
import { AppError } from "../../../shared/utils/appError";
import { condenseDiff, diffText } from "../../../shared/utils/diff";
import { logger } from "../../../shared/utils/logger";
import type { PageChange } from "../../signal-monitor/website/website.differ";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { extractPlans } from "../../signal-monitor/website/website.pricing";
import type { OsintFilter, PageRequest } from "../osint.types";
import { listCaptures, readCapture } from "./wayback.archive";
import { compareCaptures, toPageContent } from "./wayback.differ";
import { waybackRepository } from "./wayback.repository";
import type {
  ArchivedPageType,
  CaptureDTO,
  CaptureStructure,
  WaybackComparisonDTO,
  WaybackScanReport,
  WaybackSnapshotDTO,
} from "./wayback.types";

const PAGE_TYPES = ["homepage", "pricing"] as const;
const MONTHS_BACK = 12;

/** Fills in the year before tracking began from the Internet Archive: first
 *  which captures there are, then what's in them. Each one is saved as it's
 *  read, so a scan that's cut off goes on where it stopped.
 *
 *  These signals are recorded without announcing them: nobody should get an
 *  alert about last spring. */
export const waybackService = {
  async scanCompetitor(target: ScanTarget): Promise<WaybackScanReport> {
    const report: WaybackScanReport = { outcome: "read", found: 0, read: 0, changes: 0 };
    for (const pageType of PAGE_TYPES) report.found += await findCaptures(target, pageType);

    try {
      for (const pageType of PAGE_TYPES) await readCaptures(target, pageType, report);
    } catch (error) {
      if (!(error instanceof SourceError) || error.reason !== "rate_limited") throw error;
      // The archive turns away clients it takes for bots. Insisting would be
      // rude and make it worse, so the rest waits for the next scan.
      logger.warn("The web archive is refusing requests", { domain: target.domain });
      report.outcome = "limited";
    }
    return report;
  },

  async list(
    filter: OsintFilter,
    page: PageRequest
  ): Promise<{ items: WaybackSnapshotDTO[]; total: number }> {
    const [{ items, total }, firstIds] = await Promise.all([
      waybackRepository.list(filter, page),
      waybackRepository.firstReadableIds(filter),
    ]);
    return {
      total,
      items: items.map((row) => {
        const structure = row.structure as Partial<CaptureStructure> | null;
        return {
          id: row.id,
          competitorId: row.competitorId,
          competitorName: row.competitor.name,
          pageType: row.pageType as ArchivedPageType,
          capturedAt: row.capturedAt.toISOString(),
          snapshotUrl: row.snapshotUrl,
          isRead: row.readAt !== null,
          headline: structure?.headline ?? null,
          plans: structure?.plans ?? [],
          changeSummary: row.diffSummary,
          // Contents and structure are only ever saved together
          canCompare: row.structure !== null && !firstIds.has(row.id),
        };
      }),
    };
  },

  async compare(id: string, organizationId: string): Promise<WaybackComparisonDTO> {
    const pair = await waybackRepository.findPair(id, organizationId);
    if (!pair) throw new AppError("There's nothing to compare this version with.", 404);
    const { lines, ...counts } = diffText(pair.before.rawContent!, pair.after.rawContent!);
    return {
      before: toCaptureDTO(pair.before),
      after: toCaptureDTO(pair.after),
      ...counts,
      lines: condenseDiff(lines, 1),
    };
  },
};

function toCaptureDTO(row: WaybackSnapshot): CaptureDTO {
  const structure = row.structure as Partial<CaptureStructure> | null;
  return {
    capturedAt: row.capturedAt.toISOString(),
    snapshotUrl: row.snapshotUrl,
    headline: structure?.headline ?? null,
    plans: structure?.plans ?? [],
  };
}

async function findCaptures(target: ScanTarget, pageType: ArchivedPageType): Promise<number> {
  const own = await waybackRepository.firstOwnSnapshot(target.id, pageType);
  // A site that blocks our scraper has no snapshots, so the archive goes on
  const until = own?.scannedAt ?? new Date();
  const from = new Date(until);
  from.setUTCMonth(from.getUTCMonth() - MONTHS_BACK);

  const pageUrl = own?.url ?? `${target.domain}/${pageType === "homepage" ? "" : pageType}`;
  const captures = await listCaptures(pageUrl, from, until);
  // The archive's pick for a month can shift as it adds captures, so only
  // later ones than we have are new
  const latest = (await waybackRepository.listAll(target.id, pageType)).pop()?.capturedAt;
  const monthOf = (date: Date) => date.toISOString().slice(0, 7);
  return waybackRepository.addCaptures(
    target,
    pageType,
    captures.filter(({ capturedAt }) => !latest || monthOf(capturedAt) > monthOf(latest))
  );
}

async function readCaptures(
  target: ScanTarget,
  pageType: ArchivedPageType,
  report: WaybackScanReport
): Promise<void> {
  const captures = await waybackRepository.listAll(target.id, pageType);
  let previous: WaybackSnapshot | null = null;

  for (const capture of captures) {
    if (capture.readAt) {
      if (capture.rawContent !== null) previous = capture;
      continue;
    }
    await sleep(osintConfig.archivePauseMs);
    const page = await readCapture(capture.snapshotUrl);
    const change: PageChange | null =
      page && previous ? compareCaptures(pageType, toPageContent(previous), page) : null;
    const saved = await waybackRepository.saveContent(
      capture,
      page && {
        text: page.text,
        structure: {
          headline: page.headline,
          headings: page.headings,
          plans: pageType === "pricing" ? extractPlans(page.text, page.headings) : [],
        },
      },
      change
    );
    report.read++;
    if (change) report.changes++;
    if (page) previous = saved;
  }
}
