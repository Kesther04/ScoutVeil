import { useCallback, useEffect } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useCompetitors } from "../../competitors/hooks/useCompetitors";
import { isWaitingForScan } from "../../competitors/scanStatus";
import { dashboardApi } from "../api";

const POLL_MS = 5_000;

export function useDashboardSummary() {
  const { competitors, refetch: refetchCompetitors } = useCompetitors();
  // Listed as a dependency so the summary reloads after one is added or removed.
  const count = competitors.length;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => dashboardApi.getSummary(), [count]);
  const { data, refetch, ...rest } = useAsyncData(
    load,
    "Couldn't load your dashboard. Try refreshing."
  );

  // While a scan is on its way, keep checking so its result appears by itself
  const isWaiting = competitors.some(isWaitingForScan);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      refetchCompetitors();
      refetch();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isWaiting, refetch, refetchCompetitors]);

  return { summary: data, refetch, ...rest };
}
