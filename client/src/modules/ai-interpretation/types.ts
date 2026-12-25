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

/** A signal as shown next to what was concluded from it. */
export type CitedSignal = {
  id: string;
  type: SignalType;
  summary: string;
  detectedAt: string;
  sourceUrl: string | null;
};
export type BackedText = { text: string; signals: CitedSignal[] };
export type Story = { title: string; description: string; signals: CitedSignal[] };
export type Narrative = Story & {
  id: string;
  competitorId: string;
  competitorName: string;
  createdAt: string;
  updatedAt: string;
};

export type Digest = Threat & {
  id: string;
  competitorId: string;
  competitorName: string;
  scoreChange: number | null;
  signalCount: number;
  content: {
    headline: string;
    summary: BackedText[];
    reasoning: BackedText;
    actions: { title: string; detail: string; signals: CitedSignal[] }[];
    stories: Story[];
    writtenBy: "model" | "rules";
  };
};

/** Every competitor's digest for one period. */
export type DigestIssue = {
  periodStart: string;
  periodEnd: string;
  previous: string | null;
  next: string | null;
  digests: Digest[];
};

export type Recommendation = {
  id: string;
  competitorId: string;
  competitorName: string;
  title: string;
  detail: string;
  actioned: boolean;
  createdAt: string;
  signal: CitedSignal;
};
export type RecommendationPage = { items: Recommendation[]; total: number };

export type Alert = {
  id: string;
  competitorId: string;
  competitorName: string;
  read: boolean;
  createdAt: string;
  signal: CitedSignal;
  recommendation: Pick<Recommendation, "id" | "title" | "detail" | "actioned"> | null;
};
export type AlertPage = { items: Alert[]; total: number; unread: number };

export type AlertPreferences = {
  email: boolean;
  inApp: boolean;
  weeklyDigest: boolean;
  /** Kinds of changes to be alerted to. */
  categories: ThreatCategory[];
};
