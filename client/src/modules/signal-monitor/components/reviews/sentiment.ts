/** -1 to 1 as people say it: "72% positive" reads better than 0.44. */
export const toPercent = (sentiment: number): number => Math.round((sentiment + 1) * 50);

export function describeTone(sentiment: number | null): {
  label: string;
  tone: "green" | "red" | "neutral";
} {
  if (sentiment === null) return { label: "No opinion", tone: "neutral" };
  if (sentiment > 0.2) return { label: "Positive", tone: "green" };
  if (sentiment < -0.2) return { label: "Negative", tone: "red" };
  return { label: "Mixed", tone: "neutral" };
}
