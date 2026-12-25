import type { Prisma } from "@prisma/client";
import { profilesChanged } from "../../../infrastructure/events/competitor.events";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import type { FetchedPage, PageResult } from "../../../infrastructure/scraper/page-fetcher";
import { AppError } from "../../../shared/utils/appError";
import { condenseDiff, normalizeText, type DiffLine } from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { findProfiles } from "../../../shared/utils/profiles";
import { extractPosts } from "./website.blog";
import { detectChange, hashContent } from "./website.differ";
import { extractPlans } from "./website.pricing";
import {
  websiteRepository,
  type DiffWithSnapshots,
  type WebsiteSignal,
} from "./website.repository";
import { scrapeHomepage, scrapePage } from "./website.scraper";
import type {
  ChangeItem,
  PageContent,
  PageScanResult,
  PageSnapshotDTO,
  ScanTarget,
  SnapshotStructure,
  WebsiteChangeDTO,
} from "./website.types";

const OTHER_PAGES = ["pricing", "blog"] as const;

export const websiteService = {
  /** Scrapes each tracked page of one competitor and records what changed.
   *  A page that can't be read is reported in the results, not thrown. */
  async scanCompetitor(target: ScanTarget): Promise<PageScanResult[]> {
    const homepage = await scrapeHomepage(target.domain);
    if (homepage.ok) {
      const isNews = await websiteRepository.addProfiles(target.id, findProfiles(homepage.links));
      if (isNews) {
        profilesChanged.emit({ competitorId: target.id, organizationId: target.organizationId });
      }
    }
    const results: PageScanResult[] = [
      {
        pageType: "homepage",
        outcome: await recordPage(target, "homepage", homepage, () =>
          scrapeHomepage(target.domain)
        ),
      },
    ];

    for (const pageType of OTHER_PAGES) {
      // Nothing else on the site can work either.
      if (!homepage.ok && (homepage.reason === "dns" || homepage.reason === "unsafe")) {
        results.push({ pageType, outcome: homepage.reason });
        continue;
      }
      const scrape = () => scrapePage(target.domain, pageType, homepage.ok ? homepage : null);
      results.push({
        pageType,
        outcome: await recordPage(target, pageType, await scrape(), scrape),
      });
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

/** Compares a scraped page with its last snapshot, and saves it when it's new
 *  or has really changed. */
async function recordPage(
  target: ScanTarget,
  pageType: WebsitePageType,
  page: PageResult,
  scrapeAgain: () => Promise<PageResult>
): Promise<PageScanResult["outcome"]> {
  if (!page.ok) return page.reason;

  const content = toContent(page, pageType);
  const previous = await websiteRepository.getLatestSnapshot(target.id, pageType);
  let detected = null;

  if (previous) {
    const comparison = {
      pageType,
      previous: { ...readStructure(previous.structure), text: previous.rawContent },
      history: await websiteRepository.listOlderTexts(target.id, pageType),
    };
    if (detectChange({ ...comparison, loads: [content] })) {
      // Load it once more before believing it. Rotating content, A/B tests and
      // half-loaded pages differ between two visits. Real edits don't.
      const second = await scrapeAgain();
      if (!second.ok) return second.reason;
      detected = detectChange({ ...comparison, loads: [content, toContent(second, pageType)] });
    }
    if (!detected) {
      await websiteRepository.markSeen(previous.id, listResources(page));
      return "unchanged";
    }
  }

  const { text, ...structure } = content;
  const signal = await websiteRepository.saveSnapshot({
    target,
    pageType,
    url: page.finalUrl,
    contentHash: hashContent(text),
    text,
    structure: {
      ...structure,
      plans: pageType === "pricing" ? extractPlans(text, content.headings) : [],
    },
    resources: listResources(page),
    change: previous && detected ? { previousSnapshotId: previous.id, detected } : null,
  });
  if (signal) signalDetected.emit(signal);
  return detected ? "changed" : "baseline";
}

/** Without query strings, which carry version numbers and tracking IDs. */
function listResources({ embeds }: FetchedPage): string[] {
  return [...new Set(embeds.map((url) => url.split(/[?#]/)[0]!))].slice(0, 300);
}

const emptyStructure: SnapshotStructure = { headline: null, headings: [], plans: [], posts: [] };

function readStructure(value: Prisma.JsonValue | undefined): SnapshotStructure {
  return { ...emptyStructure, ...(value as Partial<SnapshotStructure> | null) };
}

function toContent(page: FetchedPage, pageType: WebsitePageType): PageContent {
  return {
    text: normalizeText(page.text),
    headline: page.headline,
    headings: page.headings,
    posts: pageType === "blog" ? extractPosts(page) : [],
  };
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

function toDTO(signal: WebsiteSignal, diff: DiffWithSnapshots | undefined): WebsiteChangeDTO {
  const evidence = signal.evidence as {
    pageType?: WebsitePageType;
    changes?: ChangeItem[];
  } | null;

  return {
    id: signal.id,
    competitorId: signal.competitorId,
    competitorDomain: signal.competitor.domain,
    competitorName: signal.competitor.name,
    pageType: evidence?.pageType ?? "homepage",
    detectedAt: signal.detectedAt.toISOString(),
    severity: signal.severity.toLowerCase() as WebsiteChangeDTO["severity"],
    summary: signal.summary,
    sourceUrl: signal.sourceUrl,
    changes: evidence?.changes ?? [],
    diffAddedCount: diff?.addedCount ?? 0,
    diffRemovedCount: diff?.removedCount ?? 0,
    diffLines: diff ? condenseDiff(diff.lines as DiffLine[]) : [],
    before: diff?.beforeSnapshot ? toSnapshotDTO(diff.beforeSnapshot) : null,
    after: diff ? toSnapshotDTO(diff.afterSnapshot) : null,
  };
}

function toSnapshotDTO(snapshot: DiffWithSnapshots["afterSnapshot"]): PageSnapshotDTO {
  const { headline, plans } = readStructure(snapshot.structure);
  return { capturedAt: snapshot.scannedAt.toISOString(), url: snapshot.url, headline, plans };
}
