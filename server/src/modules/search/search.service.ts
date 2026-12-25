import { COMPETITOR_LIMITS } from "../../shared/constants/planLimits";
import { subdomainService } from "../osint/subdomains/subdomain.service";
import { changelogService } from "../signal-monitor/change-log/changelog.service";
import { searchRepository } from "./search.repository";
import type { SearchResultsDTO } from "./search.types";

const PER_GROUP = 5;

/** Searches everything an organization has collected. Signals and subdomains
 *  use the same filters as their own pages, so "see all" shows these results.
 *  Competitors have no such page, so all that match are included. */
export const searchService = {
  async search(organizationId: string, q: string): Promise<SearchResultsDTO> {
    const page = { limit: PER_GROUP, offset: 0 };
    const [competitors, signals, subdomains] = await Promise.all([
      searchRepository.findCompetitors(organizationId, q, COMPETITOR_LIMITS.PAID),
      changelogService.getHistory({ organizationId, q }, page),
      subdomainService.listSubdomains({ organizationId, q }, page),
    ]);

    return {
      competitors,
      signals: {
        total: signals.total,
        items: signals.items.map(({ id, competitorName, type, summary, detectedAt }) => ({
          id,
          competitorName,
          type,
          summary,
          detectedAt,
        })),
      },
      subdomains: {
        total: subdomains.total,
        items: subdomains.items.map(({ id, competitorId, competitorName, hostname }) => ({
          id,
          competitorId,
          competitorName,
          hostname,
        })),
      },
    };
  },
};
