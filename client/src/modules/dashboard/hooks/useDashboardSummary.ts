import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useCompetitors } from "../../competitors/hooks/useCompetitors";
import { dashboardApi } from "../api";

export function useDashboardSummary() {
  const { competitors } = useCompetitors();
  // Listed as a dependency so the summary reloads after one is added or removed.
  const count = competitors.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => dashboardApi.getSummary(), [count]);
  const { data, ...rest } = useAsyncData(load, "Couldn't load your dashboard. Try refreshing.");
  return { summary: data, ...rest };
}
