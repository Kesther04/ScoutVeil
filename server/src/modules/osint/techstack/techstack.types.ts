export type Technology = { name: string; category: string | null };

export type TechStackScanReport = {
  /** "skipped" when a paid lookup isn't due yet. */
  outcome: "read" | "skipped";
  source: string;
  found: number;
  added: number;
  removed: number;
};

export interface TechStackEntryDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  technology: string;
  category: string | null;
  source: string;
  firstSeenAt: string;
  removedAt: string | null;
  sourceUrl: string;
}
