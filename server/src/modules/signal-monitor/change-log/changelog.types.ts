import type { Prisma, SignalType, ThreatLevel } from "@prisma/client";

/** What a detector provides. Every source writes this same shape. */
export interface RecordSignalInput {
  organizationId: string;
  competitorId: string;
  signalType: SignalType;
  severity: ThreatLevel;
  summary: string;
  evidence?: Prisma.InputJsonObject;
  sourceUrl?: string;
  /** Table and row holding the full detail behind this signal. */
  sourceTable: string;
  sourceRef: string;
  /** Tells apart several signals about the same row, e.g. "removed". */
  event?: string;
  detectedAt?: Date;
}
