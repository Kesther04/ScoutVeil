import type { ThreatCategory } from "../../../shared/constants/signalTypes";
import type { ScoreLevel } from "../../../shared/constants/threatLevels";
import type { SignalTypeSlug } from "../../signal-monitor/change-log/changelog.types";

/** A signal and how much of the score comes from it. Kept with the score, so
 *  its reasoning can be shown even after later scores replaced it. */
export type Contribution = {
  signalId: string;
  type: SignalTypeSlug;
  category: ThreatCategory;
  summary: string;
  detectedAt: string;
  sourceUrl: string | null;
  /** Percent of the score, 0 to 100. */
  share: number;
};

export type Contributions = {
  categories: { category: ThreatCategory; share: number; count: number }[];
  /** The ones that count the most, biggest first. */
  signals: Contribution[];
  /** Including those too small to list. */
  signalCount: number;
};

export type ComputedScore = {
  score: number;
  level: ScoreLevel;
  velocity: number | null;
  category: ThreatCategory | null;
  recency: number | null;
  reasoning: string;
  contributions: Contributions;
};

export interface ThreatScoreDTO {
  competitorId: string;
  competitorName: string;
  score: number;
  level: Lowercase<ScoreLevel>;
  velocity: number | null;
  category: ThreatCategory | null;
  reasoning: string;
  computedAt: string;
  contributions: Contributions;
  /** One score per day, oldest first. */
  history: { date: string; score: number }[];
}
