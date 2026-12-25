import type { HistoryEntry } from "../signal-monitor/types";

type Matches<Item> = {
  /** The first few. */
  items: Item[];
  /** How many match in all. */
  total: number;
};

export type SearchResults = {
  competitors: Matches<{ id: string; name: string; domain: string }>;
  signals: Matches<Pick<HistoryEntry, "id" | "competitorName" | "type" | "summary" | "detectedAt">>;
  subdomains: Matches<{
    id: string;
    competitorId: string;
    competitorName: string;
    hostname: string;
  }>;
};
