import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { aiApi } from "../api";

/** The stories a competitor's signals tell together. */
export function useNarratives(competitorId: string) {
  const load = useCallback(() => aiApi.listNarratives({ competitorId }), [competitorId]);
  const { data, ...rest } = useAsyncData(load, "Couldn't load the bigger picture. Try again.");
  return { narratives: data ?? [], ...rest };
}
