import type { ScoreLevel } from "../../../shared/constants/threatLevels";
import type { CitedSignal } from "../evidence";
import type { Story } from "../narrative/narrative.types";

/** Nothing in a digest is said without the signals behind it. */
export type BackedText = { text: string; signals: CitedSignal[] };
export type DigestAction = { title: string; detail: string; signals: CitedSignal[] };

export type DigestContent = {
  headline: string;
  summary: BackedText[];
  /** Why the threat score is what it is. */
  reasoning: BackedText;
  actions: DigestAction[];
  stories: Story[];
  writtenBy: "model" | "rules";
};

export type DigestPeriod = { start: Date; end: Date };

export interface DigestDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  score: number;
  level: Lowercase<ScoreLevel>;
  scoreChange: number | null;
  signalCount: number;
  content: DigestContent;
}

export interface DigestIssueDTO {
  periodStart: string;
  periodEnd: string;
  /** End dates of the issues around this one. */
  previous: string | null;
  next: string | null;
  digests: DigestDTO[];
}
