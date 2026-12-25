import type { FetchedPage, PageFailureReason } from "../../../infrastructure/scraper/page-fetcher";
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

export type PricingPlan = { name: string; price: string };
export type BlogPost = { title: string; url: string };

/** The parts of a page that change detection reads. */
export type PageContent = Pick<FetchedPage, "text" | "headline" | "headings"> & {
  posts: BlogPost[];
};

/** Stored next to a snapshot's text. */
export type SnapshotStructure = Omit<PageContent, "text"> & { plans: PricingPlan[] };

/** One classified change. A page can have several at once. */
export type ChangeItem =
  | { kind: "price_changed"; plan: string; from: string; to: string }
  | { kind: "plan_added"; plan: string; price: string }
  | { kind: "plan_removed"; plan: string; price: string }
  | { kind: "price_points_changed"; added: string[]; removed: string[] }
  | { kind: "headline_rewritten"; from: string; to: string }
  | { kind: "post_published"; title: string; url: string }
  | { kind: "content_changed"; added: number; removed: number };

export interface PageSnapshotDTO {
  capturedAt: string;
  url: string;
  headline: string | null;
  plans: PricingPlan[];
}

/** Exactly what the frontend's `WebsiteChange` type expects. */
export interface WebsiteChangeDTO {
  id: string;
  competitorId: string;
  competitorDomain: string;
  competitorName: string;
  pageType: WebsitePageType;
  detectedAt: string;
  severity: "low" | "medium" | "high" | "critical";
  summary: string;
  sourceUrl: string | null;
  changes: ChangeItem[];
  diffAddedCount: number;
  diffRemovedCount: number;
  diffLines: DiffLine[];
  before: PageSnapshotDTO | null;
  after: PageSnapshotDTO | null;
}
