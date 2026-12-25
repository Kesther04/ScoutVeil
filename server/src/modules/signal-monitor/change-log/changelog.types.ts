import type { Prisma, SignalType, ThreatLevel } from "@prisma/client";
import type { WebsitePageType } from "../../../shared/utils/domainParser";

/** What a detector provides. Every source writes this same shape. */
export interface RecordSignalInput {
  organizationId: string;
  competitorId: string;
  signalType: SignalType;
  severity: ThreatLevel;
  summary: string;
  evidence?: Prisma.InputJsonObject;
  sourceUrl?: string;
  /** Where it was found, shown next to the entry, e.g. "Certificate logs". */
  sourceLabel?: string;
  /** Table and row holding the full detail behind this signal. */
  sourceTable: string;
  sourceRef: string;
  /** Tells apart several signals about the same row, e.g. "removed". */
  event?: string;
  detectedAt?: Date;
}

/** Signal types as the API spells them, e.g. "job_posting". */
export type SignalTypeSlug = Lowercase<SignalType>;

export interface HistoryFilter {
  organizationId: string;
  competitorId?: string | undefined;
  signalType?: SignalType | undefined;
  /** Words to find in the summary or the competitor's name. */
  q?: string | undefined;
  /** Inclusive. */
  from?: Date | undefined;
  /** Exclusive. */
  to?: Date | undefined;
}

/** Exactly what the frontend's `HistoryEntry` type expects. */
export interface HistoryEntryDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  type: SignalTypeSlug;
  /** Only for website changes. */
  pageType: WebsitePageType | null;
  severity: Lowercase<ThreatLevel>;
  summary: string;
  detectedAt: string;
  /** Where it was seen, e.g. "Certificate logs". Null when the type says it. */
  source: string | null;
  sourceUrl: string | null;
}

export interface HistoryPageDTO {
  items: HistoryEntryDTO[];
  total: number;
}
