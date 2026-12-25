import type { SignalType, ThreatLevel } from "@prisma/client";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { changelogRepository, type SignalWithCompetitor } from "./changelog.repository";
import type { HistoryEntryDTO, HistoryFilter, HistoryPageDTO } from "./changelog.types";

/** The evidence log: everything every detector found, in one timeline. */
export const changelogService = {
  async getHistory(
    filter: HistoryFilter,
    page: { limit: number; offset: number }
  ): Promise<HistoryPageDTO> {
    const { signals, total } = await changelogRepository.list(filter, page);
    return { items: signals.map(toHistoryEntry), total };
  },

  countSince(organizationId: string, since: Date): Promise<number> {
    return changelogRepository.countSince(organizationId, since);
  },
};

function toHistoryEntry(signal: SignalWithCompetitor): HistoryEntryDTO {
  const evidence = signal.evidence as { pageType?: WebsitePageType; source?: string } | null;
  return {
    id: signal.id,
    competitorId: signal.competitorId,
    competitorName: signal.competitor.name,
    type: signal.signalType.toLowerCase() as Lowercase<SignalType>,
    pageType: signal.signalType === "WEBSITE" ? (evidence?.pageType ?? null) : null,
    severity: signal.severity.toLowerCase() as Lowercase<ThreatLevel>,
    summary: signal.summary,
    detectedAt: signal.detectedAt.toISOString(),
    source: evidence?.source ?? null,
    sourceUrl: signal.sourceUrl,
  };
}
