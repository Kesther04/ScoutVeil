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
  pages: { pageType: "homepage" | "pricing"; outcome: PageScanOutcome }[];
};

export type Competitor = {
  id: string;
  domain: string;
  name: string;
  status: CompetitorStatus;
  addedAt: string;
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangePageType: "homepage" | "pricing" | null;
  /** Null until the first scan is queued. */
  lastScan: LastScan | null;
};

export type CreateCompetitorPayload = {
  domain: string;
  name?: string;
};

export type UpdateCompetitorPayload = {
  name?: string;
  status?: CompetitorStatus;
};
