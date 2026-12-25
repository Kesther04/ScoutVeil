import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { signalMonitorApi } from "../api";

export const REVIEWS_PER_PAGE = 20;

export function useReviewSentiment(competitorId: string) {
  const load = useCallback(
    () => signalMonitorApi.listReviewSummaries({ competitorId }),
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load review sentiment. Try again.");
  return { summaries: data ?? [], ...rest };
}

type Filters = {
  /** Empty for all. */
  competitorId: string;
  tone: string;
  /** Starts at 1. */
  page: number;
};

export function useReviews({ competitorId, tone, page }: Filters) {
  const load = useCallback(
    () =>
      signalMonitorApi.listReviews({
        competitorId,
        // An empty value isn't a valid tone
        ...(tone ? { tone } : {}),
        limit: REVIEWS_PER_PAGE,
        offset: (page - 1) * REVIEWS_PER_PAGE,
      }),
    [competitorId, tone, page]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load reviews. Try again.");
  return { reviews: data?.items ?? [], total: data?.total ?? 0, ...rest };
}
