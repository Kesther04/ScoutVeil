import type { SignalType, WebsitePageType } from "../signal-monitor/types";
import type { Threat } from "../ai-interpretation/types";

export type CompetitorStatus = "active" | "paused";

export type PageScanOutcome =
  | "baseline"
  | "changed"
  | "unchanged"
  | "blocked"
  | "not_found"
  | "http_error"
  | "dns"
  | "network"
  | "timeout"
  | "empty"
  | "unsafe"
  | "browser";

export type LastScan = {
  status: "queued" | "running" | "success" | "failed";
  at: string;
  pages: { pageType: WebsitePageType; outcome: PageScanOutcome }[];
};

/** Sites where a competitor can have its own page. */
export type ProfileSite = "g2" | "capterra" | "linkedin" | "x" | "bluesky";

/** Missing: not found yet. Null: there isn't one. */
export type Profiles = Partial<Record<ProfileSite, string | null>>;

export type Competitor = {
  id: string;
  domain: string;
  name: string;
  status: CompetitorStatus;
  addedAt: string;
  profiles: Profiles;
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangeType: SignalType | null;
  lastChangePageType: WebsitePageType | null;
  /** Null until the first scan is queued. */
  lastScan: LastScan | null;
  /** Null until it was scored for the first time. */
  threat: Threat | null;
};

export type CreateCompetitorPayload = {
  domain: string;
  name?: string;
};

export type UpdateCompetitorPayload = {
  name?: string;
  status?: CompetitorStatus;
  /** Only the ones to change. Empty means there isn't one. */
  profiles?: Partial<Record<ProfileSite, string>>;
};
