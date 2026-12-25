import type { Threat } from "../ai-interpretation/types";
import type { SignalType, WebsitePageType } from "../signal-monitor/types";

export type DashboardCompetitorRow = {
  id: string;
  domain: string;
  name?: string | null;
  lastChangeAt?: string | null;
  lastChangeSummary?: string | null;
  lastChangeType?: SignalType | null;
  lastChangePageType?: WebsitePageType | null;
  threat?: Threat | null;
};

export type DashboardSummary = {
  totalCompetitors: number;
  changesThisWeek: number;
  competitors: DashboardCompetitorRow[];
};
