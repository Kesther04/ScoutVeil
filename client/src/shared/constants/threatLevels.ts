export type ThreatLevel = "low" | "medium" | "high";

/** Lowest score of each level. Mirrors the server. */
export const MEDIUM_FROM = 35;
export const HIGH_FROM = 70;

export const THREAT_LABELS: Record<ThreatLevel, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};
