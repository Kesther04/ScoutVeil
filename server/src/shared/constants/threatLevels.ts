/** Lowest score of each level. Mirrored by the client. */
export const MEDIUM_FROM = 35;
export const HIGH_FROM = 70;

export type ScoreLevel = "LOW" | "MEDIUM" | "HIGH";

export function levelOf(score: number): ScoreLevel {
  if (score >= HIGH_FROM) return "HIGH";
  return score >= MEDIUM_FROM ? "MEDIUM" : "LOW";
}
