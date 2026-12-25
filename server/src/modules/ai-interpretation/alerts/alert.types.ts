import type { ThreatCategory } from "../../../shared/constants/signalTypes";
import type { CitedSignal } from "../evidence";

export interface AlertDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  read: boolean;
  createdAt: string;
  signal: CitedSignal;
  recommendation: { id: string; title: string; detail: string; actioned: boolean } | null;
}

export interface AlertPageDTO {
  items: AlertDTO[];
  total: number;
  /** Across all pages. */
  unread: number;
}

export interface AlertPreferences {
  email: boolean;
  inApp: boolean;
  weeklyDigest: boolean;
  /** Kinds of changes to be alerted to. */
  categories: ThreatCategory[];
}
