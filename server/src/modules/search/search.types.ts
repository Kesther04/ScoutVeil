import type { SubdomainDTO } from "../osint/subdomains/subdomain.types";
import type { HistoryEntryDTO } from "../signal-monitor/change-log/changelog.types";

export interface CompetitorMatchDTO {
  id: string;
  name: string;
  domain: string;
}

type Matches<Item> = {
  /** The first few. */
  items: Item[];
  /** How many match in all. */
  total: number;
};

/** Exactly what the frontend's `SearchResults` type expects. */
export interface SearchResultsDTO {
  competitors: Matches<CompetitorMatchDTO>;
  signals: Matches<
    Pick<HistoryEntryDTO, "id" | "competitorName" | "type" | "summary" | "detectedAt">
  >;
  subdomains: Matches<Pick<SubdomainDTO, "id" | "competitorId" | "competitorName" | "hostname">>;
}
