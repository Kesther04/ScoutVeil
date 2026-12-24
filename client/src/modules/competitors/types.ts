export type CompetitorStatus = "active" | "paused";

export type Competitor = {
  id: string;
  domain: string;
  name: string;
  status: CompetitorStatus;
  addedAt: string;
  lastChangeAt: string | null;
  lastChangeSummary: string | null;
  lastChangePageType: "homepage" | "pricing" | null;
};

export type CreateCompetitorPayload = {
  domain: string;
  name?: string;
};

export type UpdateCompetitorPayload = {
  name?: string;
  status?: CompetitorStatus;
};
