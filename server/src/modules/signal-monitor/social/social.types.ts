/** Places competitors post. LinkedIn is only linked to: it forbids reading by
 *  software and has no API for other companies' pages. */
export const SOCIAL_PLATFORMS = ["linkedin", "x", "bluesky"] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type ScrapedPost = {
  externalId: string;
  url: string;
  content: string;
  likes: number | null;
  reposts: number | null;
  postedAt: Date | null;
};

export type SocialSourceStatus = "read" | "no_profile" | "needs_key" | "not_allowed" | "failed";

export type SocialRead =
  | {
      platform: SocialPlatform;
      status: "read";
      posts: ScrapedPost[];
      /** X's own ID of the account, which costs money to look up. */
      accountId?: string;
    }
  | {
      platform: SocialPlatform;
      status: Exclude<SocialSourceStatus, "read">;
      detail?: string;
      retryable?: boolean;
    };

export interface SocialPostDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  platform: SocialPlatform;
  url: string;
  content: string;
  likes: number | null;
  reposts: number | null;
  postedAt: string | null;
}

export interface NarrativeShiftDTO {
  /** The signal's ID. */
  id: string;
  competitorId: string;
  competitorName: string;
  theme: string;
  summary: string;
  explanation: string | null;
  /** Share of messages about the theme, 0 to 1. */
  before: number;
  after: number;
  examples: { text: string; url: string | null }[];
  detectedAt: string;
}

export interface SocialSummaryDTO {
  shifts: NarrativeShiftDTO[];
  accounts: {
    competitorId: string;
    competitorName: string;
    platform: SocialPlatform;
    status: SocialSourceStatus | "waiting";
    url: string | null;
    postsThisMonth: number;
  }[];
}
