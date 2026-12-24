import type { PageFailureReason } from "../../../infrastructure/scraper/page-fetcher";
import type { DiffLine } from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";

export interface ScanTarget {
  id: string;
  organizationId: string;
  domain: string;
}

/** What happened to one page during a scan. */
export type PageScanResult = {
  pageType: WebsitePageType;
  outcome: "baseline" | "changed" | "unchanged" | PageFailureReason;
};

/** Exactly what the frontend's `WebsiteChange` type expects. */
export interface WebsiteChangeDTO {
  id: string;
  competitorId: string;
  competitorDomain: string;
  competitorName: string;
  pageType: WebsitePageType;
  detectedAt: string;
  summary: string;
  diffAddedCount: number;
  diffRemovedCount: number;
  diffLines: DiffLine[];
  beforeSnapshotUrl: string | null;
  afterSnapshotUrl: string | null;
}
