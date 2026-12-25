import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { aiApi } from "../api";

type Options = {
  competitorId?: string;
  status?: "open" | "done";
  limit: number;
  /** Starts at 1. */
  page?: number;
};

export function useRecommendations({ competitorId, status, limit, page = 1 }: Options) {
  const load = useCallback(
    () => aiApi.listRecommendations({ competitorId, status, limit, offset: (page - 1) * limit }),
    [competitorId, status, limit, page]
  );
  const { data, refetch, ...rest } = useAsyncData(
    load,
    "Couldn't load the recommendations. Try again."
  );
  const setDone = async (id: string, isDone: boolean) => {
    await aiApi.setRecommendationDone(id, isDone);
    refetch();
  };
  return { recommendations: data?.items ?? [], total: data?.total ?? 0, refetch, setDone, ...rest };
}
