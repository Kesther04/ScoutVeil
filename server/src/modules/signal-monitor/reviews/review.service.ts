import { signalConfig } from "../../../config/signals";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import { latestSourceStatuses } from "../../../infrastructure/jobs/scan-history";
import type { Profiles } from "../../../shared/utils/profiles";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import {
  reviewRepository,
  type ReviewFilter,
  type ReviewWithCompetitor,
} from "./review.repository";
import { readReviewSources } from "./review.scraper";
import {
  buildTrend,
  compareSentiment,
  countThemes,
  findShift,
  readReviews,
  round,
  toPercent,
  type SentimentShift,
} from "./review.sentiment";
import {
  REVIEW_SOURCES,
  type ReviewDTO,
  type ReviewSource,
  type ReviewSourceStatus,
  type ReviewSummaryDTO,
  type ReviewThemes,
  type SourceRead,
} from "./review.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a site that turned us away is left alone. */
const REST_MS = 30 * DAY_MS;

/** A shift lasts for weeks, and is news only once. */
const REPEAT_MS = 45 * DAY_MS;

export type ReviewScanResult = {
  /** "read" when at least one site was. */
  outcome: "read" | "unavailable" | "failed";
  added: number;
  sources: Record<string, ReviewSourceStatus>;
  retryable: boolean;
};

export const reviewService = {
  async scanCompetitor(target: ScanTarget): Promise<ReviewScanResult> {
    const profiles = await reviewRepository.getProfiles(target.id);
    const restingSince = new Date(Date.now() - REST_MS);
    const reads = await readReviewSources({ domain: target.domain, profiles }, (source) =>
      reviewRepository.wasBlockedSince(source, restingSince)
    );

    const known = await reviewRepository.listKnown(target.id);
    let added = 0;
    for (const read of reads) {
      if (read.status === "read") added += await saveReviews(target, read, known);
    }
    // A site read for the first time brings years of reviews with it, and its
    // own level of kindness. Only sites followed before can show a change.
    const followed = [...new Set(known.map(({ source }) => source))];
    if (added > 0 && followed.length > 0) await reportShift(target, followed);

    const failed = reads.filter((read) => read.status === "failed");
    const wasRead = reads.some((read) => read.status === "read");
    const wasTurnedAway = reads.some((read) => read.status === "blocked");
    return {
      outcome: wasRead ? "read" : failed.length > 0 && !wasTurnedAway ? "failed" : "unavailable",
      added,
      sources: Object.fromEntries(reads.map(({ source, status }) => [source, status])),
      retryable: failed.some((read) => "retryable" in read && read.retryable === true),
    };
  },

  async listReviews(filter: ReviewFilter, page: { limit: number; offset: number }) {
    const { items, total } = await reviewRepository.list(filter, page);
    return { items: items.map(toDTO), total };
  },

  async getSummaries(organizationId: string, competitorId?: string): Promise<ReviewSummaryDTO[]> {
    const competitors = await reviewRepository.listForSummary(organizationId, competitorId);
    const statuses = await latestSourceStatuses(
      competitors.map(({ id }) => id),
      "review-scan"
    );
    return competitors.map(({ id, name, domain, profiles, reviews }) => {
      const { recent, usual } = compareSentiment(reviews);
      const ratings = reviews.flatMap(({ rating }) => (rating === null ? [] : [rating]));
      return {
        competitorId: id,
        competitorName: name,
        total: reviews.length,
        averageRating: ratings.length
          ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
          : null,
        sentiment: recent.average === null ? null : round(recent.average),
        usualSentiment: usual.average === null ? null : round(usual.average),
        trend: buildTrend(reviews),
        complaints: countThemes(reviews, "complaints").slice(0, 5),
        praise: countThemes(reviews, "praise").slice(0, 5),
        sources: REVIEW_SOURCES.map((source) => ({
          source,
          ...describeSource(source, domain, profiles as Profiles, statuses.get(id)?.[source]),
        })),
      };
    });
  },
};

/** What's true now comes first: a key or an address may have been added since
 *  the last scan. */
function describeSource(
  source: ReviewSource,
  domain: string,
  profiles: Profiles,
  lastStatus: unknown
): { status: ReviewSourceStatus | "waiting"; url: string | null } {
  const last = lastStatus as ReviewSourceStatus | undefined;
  if (source === "trustpilot") {
    const url = `https://www.trustpilot.com/review/${domain}`;
    if (last === "read") return { status: "read", url };
    if (!signalConfig.trustpilot.enabled) return { status: "needs_key", url: null };
    return { status: !last || last === "needs_key" ? "waiting" : last, url: null };
  }
  const url = profiles[source] ?? null;
  if (!url) return { status: "no_profile", url };
  return { status: last ?? "waiting", url };
}

async function saveReviews(
  target: ScanTarget,
  { source, reviews }: Extract<SourceRead, { status: "read" }>,
  known: { source: string; externalId: string; reviewedAt: Date | null }[]
): Promise<number> {
  const mine = known.filter((review) => review.source === source);
  const knownIds = new Set(mine.map(({ externalId }) => externalId));
  const fresh = reviews.filter(({ externalId }) => !knownIds.has(externalId));

  if (source === "trustpilot") {
    // Newer than the oldest one shown but not shown: it was taken down
    const oldest = Math.min(...reviews.map((r) => r.reviewedAt?.getTime() ?? Infinity));
    const shown = new Set(reviews.map(({ externalId }) => externalId));
    const gone = mine.filter(
      ({ externalId, reviewedAt }) =>
        !shown.has(externalId) && reviewedAt && reviewedAt.getTime() > oldest
    );
    await reviewRepository.remove(
      target.id,
      source,
      gone.map(({ externalId }) => externalId)
    );
    await reviewRepository.dropOldTexts(target.id, source);
  }

  const readings = await readReviews(fresh);
  return reviewRepository.add(
    target,
    fresh.map((review, index) => ({ ...review, ...readings[index]!, source }))
  );
}

async function reportShift(target: ScanTarget, sources: string[]): Promise<void> {
  const reviews = await reviewRepository.listScored(target.id, sources);
  const shift = findShift(reviews);
  if (!shift) return;
  const since = new Date(Date.now() - REPEAT_MS);
  if (await reviewRepository.hasShiftSince(target.id, shift.direction, since)) return;

  const newest = reviews
    .filter((review) => review.reviewedAt)
    .sort((a, b) => b.reviewedAt!.getTime() - a.reviewedAt!.getTime())[0]!;
  const signal = await reviewRepository.recordSignal(
    describeShift(target, shift, newest, countThemes(reviews, themeKind(shift), { days: 30 }))
  );
  signalDetected.emit(signal);
}

const themeKind = ({ direction }: SentimentShift): keyof ReviewThemes =>
  direction === "drop" ? "complaints" : "praise";

function describeShift(
  target: ScanTarget,
  { direction, from, to }: SentimentShift,
  newest: { id: string; url: string | null },
  themes: { theme: string; count: number }[]
): RecordSignalInput {
  const about = themes.slice(0, 2).map(({ theme }) => theme.toLowerCase());
  const reason = about.length
    ? `, with ${direction === "drop" ? "complaints" : "praise"} about ${about.join(" and ")}`
    : "";
  return {
    competitorId: target.id,
    organizationId: target.organizationId,
    signalType: "REVIEW",
    severity: Math.abs(to - from) >= 0.6 ? "HIGH" : "MEDIUM",
    summary: `Reviews turned ${direction === "drop" ? "worse" : "better"}: ${toPercent(from)}% positive to ${toPercent(to)}%${reason}`,
    evidence: { event: direction, from: round(from), to: round(to), themes },
    ...(newest.url ? { sourceUrl: newest.url } : {}),
    sourceTable: "reviews",
    sourceRef: newest.id,
    event: direction,
  };
}

function toDTO(review: ReviewWithCompetitor): ReviewDTO {
  const themes = review.themes as ReviewThemes | null;
  return {
    id: review.id,
    competitorId: review.competitorId,
    competitorName: review.competitor.name,
    source: review.source as ReviewSource,
    url: review.url,
    rating: review.rating,
    sentiment: review.sentimentScore,
    title: review.title,
    content: review.content,
    complaints: themes?.complaints ?? [],
    praise: themes?.praise ?? [],
    reviewedAt: review.reviewedAt?.toISOString() ?? null,
  };
}
