import type { ThreatLevel } from "../../shared/constants/threatLevels";
import type { SignalType } from "../signal-monitor/types";

export type Threat = { score: number; level: ThreatLevel };

export type ThreatCategory =
  "pricing" | "messaging" | "company" | "hiring" | "customers" | "product" | "infrastructure";

export type ThreatScore = Threat & {
  competitorId: string;
  competitorName: string;
  /** Recent activity as a multiple of the usual. Null: too new to tell. */
  velocity: number | null;
  category: ThreatCategory | null;
  reasoning: string;
  computedAt: string;
  contributions: {
    categories: { category: ThreatCategory; share: number; count: number }[];
    signals: {
      signalId: string;
      type: SignalType;
      category: ThreatCategory;
      summary: string;
      detectedAt: string;
      sourceUrl: string | null;
      /** Percent of the score. */
      share: number;
    }[];
    signalCount: number;
  };
  history: { date: string; score: number }[];
};
