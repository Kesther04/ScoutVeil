/** "funding" covers acquisitions and listings too. */
export const COMPANY_NEWS_TYPES = ["funding", "exec_change", "press"] as const;
export type CompanyNewsType = (typeof COMPANY_NEWS_TYPES)[number];

/** Their own press page, their own blog, or news sites found through GDELT. */
export type CompanySource = "newsroom" | "blog" | "gdelt";

export type FoundNews = {
  source: CompanySource;
  title: string;
  url: string;
  publisher: string;
  /** Null when the page doesn't say. */
  publishedAt: Date | null;
};

export type ClassifiedNews = FoundNews & { type: CompanyNewsType };

export type CompanySourceStatus = "read" | "no_page" | "failed";

export interface CompanyNewsDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  type: CompanyNewsType;
  title: string;
  url: string;
  publisher: string | null;
  source: CompanySource;
  occurredAt: string | null;
}

export interface CompanySummaryDTO {
  /** Newest first, from the last six months. */
  funding: CompanyNewsDTO[];
  execChanges: CompanyNewsDTO[];
  /** News articles naming each competitor in the last 30 days, most first. */
  shareOfVoice: { competitorId: string; competitorName: string; mentions: number }[];
}
