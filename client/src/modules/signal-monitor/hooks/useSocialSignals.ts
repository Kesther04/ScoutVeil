import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { signalMonitorApi } from "../api";

export const POSTS_PER_PAGE = 20;

export function useSocialSummary(competitorId: string) {
  const load = useCallback(
    () => signalMonitorApi.getSocialSummary({ competitorId }),
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load social activity. Try again.");
  return { summary: data, ...rest };
}

/** `page` starts at 1. */
export function useSocialSignals(competitorId: string, page: number) {
  const load = useCallback(
    () =>
      signalMonitorApi.listSocialPosts({
        competitorId,
        limit: POSTS_PER_PAGE,
        offset: (page - 1) * POSTS_PER_PAGE,
      }),
    [competitorId, page]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load posts. Try again.");
  return { posts: data?.items ?? [], total: data?.total ?? 0, ...rest };
}
