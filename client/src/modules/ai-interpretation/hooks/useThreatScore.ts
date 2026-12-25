import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { aiApi } from "../api";

/** Null while a competitor hasn't been scored yet. */
export function useThreatScore(competitorId: string) {
  const load = useCallback(
    async () => (await aiApi.listThreatScores({ competitorId }))[0] ?? null,
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load the threat score. Try again.");
  return { threatScore: data, ...rest };
}

/** Every competitor's score, highest first. */
export function useThreatScores() {
  const load = useCallback(() => aiApi.listThreatScores({}), []);
  const { data, ...rest } = useAsyncData(load, "Couldn't load threat scores. Try again.");
  return { threatScores: data ?? [], ...rest };
}
