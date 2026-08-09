// import type { WebsiteSnapshot } from "@prisma/client";

// /**
//  * Input options passed to the scan and diff service method
//  */
// export interface ScrapePageOptions {
//   competitorId: string;
//   url: string;
//   pageType: "HOMEPAGE" | "PRICING" | string;
// }

// /**
//  * Payload structure for persisting a new website snapshot in the database
//  */
// export interface CreateSnapshotInput {
//   competitorId: string;
//   pageType: string;
//   url: string;
//   contentHash: string;
//   rawContent: string;
//   diffSummary?: string | null;
// }

// /**
//  * Result structure returned by the text diff engine
//  */
// export interface DiffResult {
//   hasChanges: boolean;
//   diffSummary: string;
//   addedLines: number;
//   removedLines: number;
// }

// export type { WebsiteSnapshot };

// src/modules/signal-monitor/website/website.types.ts
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import type { DiffLine } from "../../../shared/utils/diff";

export type { WebsitePageType, DiffLine };

/** Stored on WebsiteSnapshot.diffSummary as JSON — the full diff against
 *  the previous snapshot for that page, computed at scan time. */
export type StoredDiff = {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
};

export type ScanPageResult = {
  pageType: WebsitePageType;
  changed: boolean;
  isFirstSnapshot: boolean;
};

/** Exactly what the frontend's `WebsiteChange` type expects. */
export interface WebsiteChangeDTO {
  id: string;
  competitorId: string;
  competitorDomain: string;
  competitorName: string | null;
  pageType: WebsitePageType;
  detectedAt: string;
  summary: string;
  diffAddedCount: number;
  diffRemovedCount: number;
  diffLines: DiffLine[];
  beforeSnapshotUrl: string | null;
  afterSnapshotUrl: string | null;
}

export interface ListWebsiteChangesFilter {
  competitorId?: string | undefined;
}
