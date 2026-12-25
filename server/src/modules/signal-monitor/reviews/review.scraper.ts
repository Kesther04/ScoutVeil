import { createHash } from "crypto";
import { signalConfig } from "../../../config/signals";
import { SourceError } from "../../../infrastructure/http/public-source";
import { signalSources } from "../../../infrastructure/http/signal-sources";
import { fetchPage } from "../../../infrastructure/scraper/page-fetcher";
import { isAllowedByRobots } from "../../../infrastructure/scraper/robots";
import type { Profiles } from "../../../shared/utils/profiles";
import type { ReviewSource, ScrapedReview, SourceRead } from "./review.types";

const MAX_CONTENT = 4_000;

/** Reads every review site that can be read. These sites don't want scrapers,
 *  so: only pages their robots.txt allows, one plain visit without proxies or
 *  retries, and a long rest once they say no. Trustpilot allows none at all
 *  and is only read through its API. */
export async function readReviewSources(
  target: { domain: string; profiles: Profiles },
  isResting: (source: ReviewSource) => Promise<boolean>
): Promise<SourceRead[]> {
  const reads: SourceRead[] = [];
  for (const source of ["g2", "capterra"] as const) {
    const url = target.profiles[source];
    if (!url) reads.push({ source, status: "no_profile" });
    else if (await isResting(source)) reads.push({ source, status: "resting" });
    else reads.push(await readReviewPage(source, url));
  }
  reads.push(await readTrustpilot(target.domain));
  return reads;
}

async function readReviewPage(source: "g2" | "capterra", url: string): Promise<SourceRead> {
  if (!(await isAllowedByRobots(url))) return { source, status: "not_allowed" };

  const page = await fetchPage(url, { once: true, structuredData: true });
  if (!page.ok) {
    if (page.reason === "blocked") return { source, status: "blocked" };
    if (page.reason === "not_found") return { source, status: "no_profile" };
    return { source, status: "failed", detail: page.reason, retryable: page.reason === "timeout" };
  }
  const reviews = parseReviews(page.structuredData ?? [], url);
  // Review pages always describe their reviews for search engines. Without
  // that this is some other page, such as a "checking your browser" one.
  return reviews.length > 0
    ? { source, status: "read", url, reviews }
    : { source, status: "failed", detail: "no reviews on the page", retryable: false };
}

/** Finds schema.org reviews anywhere inside a page's structured data. */
export function parseReviews(data: unknown[], pageUrl: string): ScrapedReview[] {
  const found = new Map<string, ScrapedReview>();
  const visit = (node: unknown, depth: number): void => {
    if (typeof node !== "object" || node === null || depth > 8) return;
    if (Array.isArray(node)) return node.forEach((item) => visit(item, depth + 1));
    const item = node as Record<string, unknown>;
    if ([item["@type"]].flat().includes("Review")) {
      const review = toReview(item, pageUrl);
      if (review) found.set(review.externalId, review);
    }
    Object.values(item).forEach((value) => visit(value, depth + 1));
  };
  visit(data, 0);
  return [...found.values()];
}

function toReview(item: Record<string, unknown>, pageUrl: string): ScrapedReview | null {
  const content = (text(item.reviewBody) ?? text(item.description) ?? "").slice(0, MAX_CONTENT);
  const rating = readRating(item);
  if (!content && rating === null) return null;

  const url = safeUrl(text(item.url), pageUrl);
  const reviewedAt = readDate(text(item.datePublished));
  // Not every site gives its reviews an ID, so the text stands in for it
  const identity =
    text(item["@id"]) ?? url ?? `${reviewedAt?.toISOString()} ${rating} ${content.slice(0, 500)}`;
  return {
    externalId: createHash("sha256").update(identity).digest("hex").slice(0, 32),
    url,
    rating,
    title: (text(item.name) ?? text(item.headline))?.slice(0, 300) ?? null,
    content,
    reviewedAt,
  };
}

function readRating(item: Record<string, unknown>): number | null {
  const rating = (
    typeof item.reviewRating === "object" && item.reviewRating !== null ? item.reviewRating : item
  ) as Record<string, unknown>;
  const value = Number.parseFloat(String(rating.ratingValue));
  const best = Number.parseFloat(String(rating.bestRating ?? 5)) || 5;
  if (!Number.isFinite(value) || value < 0 || value > best) return null;
  return Math.round((value / best) * 50) / 10;
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function readDate(value: string | null): Date | null {
  const date = new Date(value ?? NaN);
  return Number.isNaN(date.getTime()) || date.getTime() > Date.now() ? null : date;
}

function safeUrl(value: string | null, base: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

type TrustpilotReview = {
  id: string;
  stars: number;
  title?: string | null;
  text?: string | null;
  createdAt: string;
};

/** https://developers.trustpilot.com/data-solutions-api: the newest five. */
async function readTrustpilot(domain: string): Promise<SourceRead> {
  const source = "trustpilot";
  if (!signalConfig.trustpilot.enabled) return { source, status: "needs_key" };
  try {
    const found = await signalSources.trustpilot.getJson<unknown>("/v1/business-units", { domain });
    const id = findUnitId(found);
    if (!id) return { source, status: "no_profile" };

    const { reviews = [] } = await signalSources.trustpilot.getJson<{
      reviews?: TrustpilotReview[];
    }>(`/v1/business-units/${encodeURIComponent(id)}/reviews/latest`);
    return {
      source,
      status: "read",
      url: `https://www.trustpilot.com/review/${domain}`,
      reviews: reviews.map((review) => ({
        externalId: review.id,
        url: `https://www.trustpilot.com/reviews/${encodeURIComponent(review.id)}`,
        rating: review.stars,
        title: text(review.title),
        content: (text(review.text) ?? "").slice(0, MAX_CONTENT),
        reviewedAt: readDate(review.createdAt),
      })),
    };
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    if (error.reason === "not_found") return { source, status: "no_profile" };
    return { source, status: "failed", detail: error.message, retryable: error.retryable };
  }
}

/** The lookup's answer is a business unit, or a list of them. */
function findUnitId(answer: unknown): string | null {
  const body = answer as { businessUnits?: unknown } | null;
  const [unit] = [body?.businessUnits ?? body].flat() as {
    id?: unknown;
    businessUnitId?: unknown;
  }[];
  return text(unit?.id) ?? text(unit?.businessUnitId);
}
