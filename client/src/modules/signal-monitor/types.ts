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

export type ReviewSource = "g2" | "capterra" | "trustpilot";

export type Review = {
  id: string;
  competitorId: string;
  competitorName: string;
  source: ReviewSource;
  url: string | null;
  /** Out of 5. */
  rating: number | null;
  /** -1 to 1. */
  sentiment: number | null;
  title: string | null;
  /** Empty when the source only lets it be kept for a while. */
  content: string;
  complaints: string[];
  praise: string[];
  reviewedAt: string | null;
};

export type ReviewPage = { items: Review[]; total: number };

export type ReviewSourceStatus =
  | "waiting"
  | "read"
  | "no_profile"
  | "needs_key"
  | "blocked"
  | "resting"
  | "not_allowed"
  | "failed";

export type ReviewTrendPoint = {
  date: string;
  /** Average of the 30 days before. Null without reviews. */
  sentiment: number | null;
  reviews: number;
};

export type ReviewSummary = {
  competitorId: string;
  competitorName: string;
  total: number;
  averageRating: number | null;
  /** Last 30 days, and the 90 days before. -1 to 1. */
  sentiment: number | null;
  usualSentiment: number | null;
  trend: ReviewTrendPoint[];
  complaints: { theme: string; count: number }[];
  praise: { theme: string; count: number }[];
  sources: { source: ReviewSource; status: ReviewSourceStatus; url: string | null }[];
};

export type SocialPlatform = "linkedin" | "x" | "bluesky";

export type SocialPost = {
  id: string;
  competitorId: string;
  competitorName: string;
  platform: SocialPlatform;
  url: string;
  content: string;
  likes: number | null;
  reposts: number | null;
  postedAt: string | null;
};

export type SocialPostPage = { items: SocialPost[]; total: number };

export type NarrativeShift = {
  id: string;
  competitorId: string;
  competitorName: string;
  theme: string;
  summary: string;
  /** From the language model, when there is one. */
  explanation: string | null;
  /** Share of messages about the theme, 0 to 1. */
  before: number;
  after: number;
  examples: { text: string; url: string | null }[];
  detectedAt: string;
};

export type SocialAccount = {
  competitorId: string;
  competitorName: string;
  platform: SocialPlatform;
  status: "waiting" | "read" | "no_profile" | "needs_key" | "not_allowed" | "failed";
  url: string | null;
  postsThisMonth: number;
};

export type SocialSummary = { shifts: NarrativeShift[]; accounts: SocialAccount[] };

export type CompanyNewsType = "funding" | "exec_change" | "press";

export type CompanyNews = {
  id: string;
  competitorId: string;
  competitorName: string;
  type: CompanyNewsType;
  title: string;
  url: string;
  publisher: string | null;
  /** Their own site, or news sites found through GDELT. */
  source: "newsroom" | "blog" | "gdelt";
  occurredAt: string | null;
};

export type CompanyNewsPage = { items: CompanyNews[]; total: number };

export type CompanySummary = {
  funding: CompanyNews[];
  execChanges: CompanyNews[];
  shareOfVoice: { competitorId: string; competitorName: string; mentions: number }[];
};

export type SignalType =
  | "website"
  | "job_posting"
  | "review"
  | "social"
  | "company"
  | "subdomain"
  | "dns"
  | "techstack"
  | "whois"
  | "wayback"
  | "ssl";

/** One line of the evidence log. */
export type HistoryEntry = {
  id: string;
  competitorId: string;
  competitorName: string;
  type: SignalType;
  /** Only for website changes. */
  pageType: WebsitePageType | null;
  severity: Severity;
  summary: string;
  detectedAt: string;
  source: string | null;
  sourceUrl: string | null;
};

export type HistoryPage = { items: HistoryEntry[]; total: number };

export type HistoryFilters = {
  /** Empty for all. */
  competitorId?: string;
  type?: string;
  /** Words in the summary or the competitor's name. */
  q?: string;
  /** Local calendar days, "2026-03-01". Both are included. */
  from?: string;
  to?: string;
};
