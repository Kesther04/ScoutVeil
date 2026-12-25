import type { Signal } from "@prisma/client";
import { weighSignal, type ThreatCategory } from "../../../shared/constants/signalTypes";
import { levelOf } from "../../../shared/constants/threatLevels";
import type { SignalTypeSlug } from "../../signal-monitor/change-log/changelog.types";
import type { ComputedScore } from "./threatscore.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Older signals no longer count. */
export const WINDOW_DAYS = 45;

/** After this many days a signal counts for half. */
const HALF_LIFE_DAYS = 12;

const SEVERITY = { LOW: 0.7, MEDIUM: 1, HIGH: 1.4, CRITICAL: 1.8 } as const;

/** Each further signal of a kind adds less than the one before, so thirty job
 *  postings can't outweigh a new pricing page. */
const REPEAT_FACTOR = 0.6;

/** The amount of activity that makes a score of 63. */
const SCALE = 26;

const VELOCITY_DAYS = 14;
/** How far back "usual" looks. */
export const HISTORY_DAYS = 90;
const MIN_HISTORY_DAYS = 21;
const MAX_LISTED = 10;

type ScoredSignal = Pick<
  Signal,
  "id" | "signalType" | "severity" | "summary" | "evidence" | "detectedAt" | "sourceUrl"
>;

/** Scores how much of a threat a competitor is right now, from three things:
 *  what kind of signals there are, how recent they are, and whether they come
 *  faster than usual. The same signals always give the same score.
 *  `signals` should reach back HISTORY_DAYS. */
export function computeThreatScore(
  signals: ScoredSignal[],
  trackedSince: Date,
  now = new Date()
): ComputedScore {
  const ageOf = ({ detectedAt }: ScoredSignal) =>
    Math.max(0, (now.getTime() - detectedAt.getTime()) / DAY_MS);
  const past = signals.filter(({ detectedAt }) => detectedAt <= now);

  const weighed = past
    .filter((signal) => ageOf(signal) <= WINDOW_DAYS)
    .map((signal) => {
      const { category, weight } = weighSignal(signal);
      const decay = 0.5 ** (ageOf(signal) / HALF_LIFE_DAYS);
      return { signal, category, points: weight * SEVERITY[signal.severity] * decay };
    })
    .filter(({ points }) => points > 0)
    .sort((a, b) => b.points - a.points);

  const seen = new Map<ThreatCategory, number>();
  const counted = weighed.map((item) => {
    const before = seen.get(item.category) ?? 0;
    seen.set(item.category, before + 1);
    return { ...item, points: item.points * REPEAT_FACTOR ** before };
  });
  const total = counted.reduce((sum, { points }) => sum + points, 0);

  const velocity = measureVelocity(past, trackedSince, now, ageOf);
  // From 0.85 when they've gone quiet to 1.25 at three times the usual pace
  const pace = velocity === null ? 1 : Math.min(1.25, 0.85 + 0.15 * velocity);
  const score = Math.round(100 * (1 - Math.exp((-total * pace) / SCALE)));

  const share = (points: number) => (total > 0 ? Math.round((points / total) * 100) : 0);
  const categories = [...seen]
    .map(([category, count]) => ({
      category,
      count,
      share: share(
        counted.reduce((sum, item) => sum + (item.category === category ? item.points : 0), 0)
      ),
    }))
    .sort((a, b) => b.share - a.share);
  const top = [...counted].sort((a, b) => b.points - a.points);

  return {
    score,
    level: levelOf(score),
    velocity,
    category: categories[0]?.category ?? null,
    recency: counted.length ? Math.round(Math.min(...counted.map((c) => ageOf(c.signal)))) : null,
    reasoning: explain(categories, velocity, top[0]?.signal.summary),
    contributions: {
      categories,
      signals: top.slice(0, MAX_LISTED).map(({ signal, category, points }) => ({
        signalId: signal.id,
        type: signal.signalType.toLowerCase() as SignalTypeSlug,
        category,
        summary: signal.summary,
        detectedAt: signal.detectedAt.toISOString(),
        sourceUrl: signal.sourceUrl,
        share: share(points),
      })),
      signalCount: counted.length,
    },
  };
}

/** Weight per day over two weeks, against the time before. */
function measureVelocity(
  signals: ScoredSignal[],
  trackedSince: Date,
  now: Date,
  ageOf: (signal: ScoredSignal) => number
): number | null {
  const trackedDays = (now.getTime() - trackedSince.getTime()) / DAY_MS;
  const usualDays = Math.min(HISTORY_DAYS, trackedDays) - VELOCITY_DAYS;
  if (usualDays < MIN_HISTORY_DAYS) return null;

  let recent = 0;
  let before = 0;
  for (const signal of signals) {
    const { weight } = weighSignal(signal);
    if (ageOf(signal) <= VELOCITY_DAYS) recent += weight;
    else if (ageOf(signal) <= VELOCITY_DAYS + usualDays) before += weight;
  }
  if (recent === 0) return 0;
  // Never less than a tenth of a point a day: after months of silence, any
  // signal at all would look like an explosion
  const usual = Math.max(before / usualDays, 0.1);
  return Math.round((recent / VELOCITY_DAYS / usual) * 10) / 10;
}

const CATEGORY_NAMES: Record<ThreatCategory, string> = {
  pricing: "pricing",
  messaging: "messaging",
  company: "company news",
  hiring: "hiring",
  customers: "customer sentiment",
  product: "product activity",
  infrastructure: "infrastructure changes",
};

function explain(
  categories: ComputedScore["contributions"]["categories"],
  velocity: number | null,
  biggest: string | undefined
): string {
  if (!biggest) return `Nothing noteworthy in the last ${WINDOW_DAYS} days.`;
  const main = categories
    .filter(({ share }) => share >= 15)
    .slice(0, 3)
    .map(({ category }) => CATEGORY_NAMES[category]);
  const list =
    main.length > 1 ? `${main.slice(0, -1).join(", ")} and ${main[main.length - 1]}` : main[0];
  const pace =
    velocity === null
      ? ""
      : velocity >= 1.5
        ? ` Activity over the last two weeks is about ${velocity >= 10 ? "ten or more" : Math.round(velocity)} times their usual.`
        : velocity <= 0.5
          ? " They've been quieter than usual over the last two weeks."
          : "";
  return `Driven by ${list}. What counts most: ${biggest.replace(/\.$/, "")}.${pace}`;
}
