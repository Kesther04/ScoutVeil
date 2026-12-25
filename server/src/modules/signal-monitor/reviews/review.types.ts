export const REVIEW_SOURCES = ["g2", "capterra", "trustpilot"] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];

/** What people keep bringing up. A fixed list, so mentions can be counted. */
export const REVIEW_THEMES = [
  "Pricing",
  "Billing",
  "Support",
  "Ease of use",
  "Onboarding",
  "Reliability",
  "Speed",
  "Features",
  "Integrations",
  "Reporting",
] as const;
export type ReviewTheme = (typeof REVIEW_THEMES)[number];

export type ReviewThemes = { complaints: ReviewTheme[]; praise: ReviewTheme[] };

/** A review as its source shows it. The author is left out on purpose. */
export type ScrapedReview = {
  externalId: string;
  url: string | null;
  /** Out of 5. */
  rating: number | null;
  title: string | null;
  content: string;
  reviewedAt: Date | null;
};

/** How reading one site went. */
export type ReviewSourceStatus =
  | "read"
  /** We don't know the competitor's page there, or it has none. */
  | "no_profile"
  | "needs_key"
  /** The site turned us away. It's left alone for a while after that. */
  | "blocked"
  | "resting"
  /** Its robots.txt asks software to stay out. */
  | "not_allowed"
  | "failed";

export type SourceRead =
  | { source: ReviewSource; status: "read"; url: string; reviews: ScrapedReview[] }
  | {
      source: ReviewSource;
      status: Exclude<ReviewSourceStatus, "read">;
      detail?: string;
      retryable?: boolean;
    };

export interface ReviewDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  source: ReviewSource;
  url: string | null;
  rating: number | null;
  /** -1 to 1. */
  sentiment: number | null;
  title: string | null;
  content: string;
  complaints: ReviewTheme[];
  praise: ReviewTheme[];
  reviewedAt: string | null;
}

export type ThemeCount = { theme: ReviewTheme; count: number };

export interface ReviewSummaryDTO {
  competitorId: string;
  competitorName: string;
  total: number;
  averageRating: number | null;
  /** Average of the last 30 days, and of the 90 days before. */
  sentiment: number | null;
  usualSentiment: number | null;
  /** 30-day averages, a week apart, oldest first. */
  trend: { date: string; sentiment: number | null; reviews: number }[];
  /** Raised in at least two reviews of the last six months. */
  complaints: ThemeCount[];
  praise: ThemeCount[];
  sources: { source: ReviewSource; status: ReviewSourceStatus | "waiting"; url: string | null }[];
}
