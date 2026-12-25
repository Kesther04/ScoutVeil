import type { PricingPlan } from "../../signal-monitor/website/website.types";

export type ArchivedPageType = "homepage" | "pricing";

export type Capture = {
  capturedAt: Date;
  /** The capture as people see it, and its key in the database. */
  url: string;
};

export type CaptureStructure = {
  headline: string | null;
  headings: string[];
  plans: PricingPlan[];
};

export type WaybackScanReport = {
  /** "limited" when the archive listed its captures but wouldn't serve them
   *  all. The next scan goes on with the rest. */
  outcome: "read" | "limited";
  /** Captures added to the list. */
  found: number;
  /** Captures whose contents were read. */
  read: number;
  changes: number;
};

export interface WaybackSnapshotDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  pageType: ArchivedPageType;
  capturedAt: string;
  snapshotUrl: string;
  /** False when only its date and link are known so far. */
  isRead: boolean;
  headline: string | null;
  plans: PricingPlan[];
  /** What was different from the capture before. Null when nothing was. */
  changeSummary: string | null;
}
