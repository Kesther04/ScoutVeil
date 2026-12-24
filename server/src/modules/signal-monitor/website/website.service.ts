import type { WebsiteDiff } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import { AppError } from "../../../shared/utils/appError";
import { condenseDiff, normalizeText, type DiffLine } from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { detectChange, hashContent } from "./website.differ";
import { websiteRepository, type WebsiteSignal } from "./website.repository";
import { scrapePage } from "./website.scraper";
import type { PageScanResult, ScanTarget, WebsiteChangeDTO } from "./website.types";

const PAGE_TYPES: WebsitePageType[] = ["homepage", "pricing"];

export const websiteService = {
  /** Scrapes each tracked page of one competitor and records what changed.
   *  A page that can't be read is reported in the results, not thrown. */
  async scanCompetitor(target: ScanTarget): Promise<PageScanResult[]> {
    const results: PageScanResult[] = [];
    for (const pageType of PAGE_TYPES) {
      results.push({ pageType, outcome: await scanPage(target, pageType) });
    }
    return results;
  },

  async listWebsiteChanges(
    organizationId: string,
    competitorId?: string
  ): Promise<WebsiteChangeDTO[]> {
    const signals = await websiteRepository.listChanges({ organizationId, competitorId });
    return attachDiffs(signals, organizationId);
  },

  async getWebsiteChangeById(id: string, organizationId: string): Promise<WebsiteChangeDTO> {
    const signal = await websiteRepository.getChangeById(id, organizationId);
    const [change] = signal ? await attachDiffs([signal], organizationId) : [];
    if (!change) throw new AppError("Change not found.", 404);
    return change;
  },
};

async function scanPage(
  target: ScanTarget,
  pageType: WebsitePageType
): Promise<PageScanResult["outcome"]> {
  const page = await scrapePage(target.domain, pageType);
  if (!page.ok) return page.reason;

  const text = normalizeText(page.text);
  const previous = await websiteRepository.getLatestSnapshot(target.id, pageType);
  const detected = previous ? detectChange(pageType, previous.rawContent, text) : null;
  if (previous && !detected) return "unchanged";

  const signal = await websiteRepository.saveSnapshot({
    target,
    pageType,
    url: page.finalUrl,
    contentHash: hashContent(text),
    text,
    change: previous && detected ? { previousSnapshotId: previous.id, detected } : null,
  });
  if (signal) signalDetected.emit(signal);
  return detected ? "changed" : "baseline";
}

async function attachDiffs(
  signals: WebsiteSignal[],
  organizationId: string
): Promise<WebsiteChangeDTO[]> {
  const ids = signals.map((signal) => signal.sourceRef).filter((id) => id !== null);
  const diffs = await websiteRepository.getDiffsByIds(ids, organizationId);
  const diffById = new Map(diffs.map((diff) => [diff.id, diff]));
  return signals.map((signal) => toDTO(signal, diffById.get(signal.sourceRef ?? "")));
}

function toDTO(signal: WebsiteSignal, diff: WebsiteDiff | undefined): WebsiteChangeDTO {
  const evidence = signal.evidence as { pageType?: WebsitePageType } | null;

  return {
    id: signal.id,
    competitorId: signal.competitorId,
    competitorDomain: signal.competitor.domain,
    competitorName: signal.competitor.name,
    pageType: evidence?.pageType ?? "homepage",
    detectedAt: signal.detectedAt.toISOString(),
    summary: signal.summary,
    diffAddedCount: diff?.addedCount ?? 0,
    diffRemovedCount: diff?.removedCount ?? 0,
    diffLines: diff ? condenseDiff(diff.lines as DiffLine[]) : [],
    beforeSnapshotUrl: null,
    afterSnapshotUrl: null,
  };
}
