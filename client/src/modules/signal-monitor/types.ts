import type { DiffLine } from "../../shared/utils/diff";

export type WebsitePageType = "homepage" | "pricing" | "blog";

export type Severity = "low" | "medium" | "high" | "critical";

export type PricingPlan = { name: string; price: string };

/** One classified change. Mirrors ChangeItem on the server. */
export type WebsiteChangeItem =
  | { kind: "price_changed"; plan: string; from: string; to: string }
  | { kind: "plan_added"; plan: string; price: string }
  | { kind: "plan_removed"; plan: string; price: string }
  | { kind: "price_points_changed"; added: string[]; removed: string[] }
  | { kind: "headline_rewritten"; from: string; to: string }
  | { kind: "post_published"; title: string; url: string }
  | { kind: "content_changed"; added: number; removed: number };

export type PageSnapshot = {
  capturedAt: string;
  url: string;
  headline: string | null;
  plans: PricingPlan[];
};

export type WebsiteChange = {
  id: string;
  competitorId: string;
  competitorDomain: string;
  competitorName: string;
  pageType: WebsitePageType;
  detectedAt: string;
  severity: Severity;
  summary: string;
  sourceUrl: string | null;
  changes: WebsiteChangeItem[];
  diffAddedCount: number;
  diffRemovedCount: number;
  diffLines: DiffLine[];
  before: PageSnapshot | null;
  after: PageSnapshot | null;
};

export type ListWebsiteChangesParams = {
  competitorId?: string;
};

export type JobStatus = "open" | "closed";

export type JobPosting = {
  id: string;
  competitorId: string;
  competitorName: string;
  title: string;
  department: string | null;
  location: string | null;
  url: string;
  isEnterprise: boolean;
  /** Null when it was already up as tracking began and the board doesn't say. */
  postedAt: string | null;
  firstSeenAt: string;
  removedAt: string | null;
};

export type JobPostingPage = { items: JobPosting[]; total: number };

export type JobFilters = {
  competitorId?: string;
  department?: string;
  status?: JobStatus;
};

export type DepartmentMix = {
  departments: { department: string; open: number; openedRecently: number }[];
  weeks: { weekEnding: string; counts: Record<string, number> }[];
};
