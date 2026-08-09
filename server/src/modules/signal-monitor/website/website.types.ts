import type { WebsiteSnapshot } from "@prisma/client";

/**
 * Input options passed to the scan and diff service method
 */
export interface ScrapePageOptions {
  competitorId: string;
  url: string;
  pageType: "HOMEPAGE" | "PRICING" | string;
}

/**
 * Payload structure for persisting a new website snapshot in the database
 */
export interface CreateSnapshotInput {
  competitorId: string;
  pageType: string;
  url: string;
  contentHash: string;
  rawContent: string;
  diffSummary?: string | null;
}

/**
 * Result structure returned by the text diff engine
 */
export interface DiffResult {
  hasChanges: boolean;
  diffSummary: string;
  addedLines: number;
  removedLines: number;
}

export type { WebsiteSnapshot };