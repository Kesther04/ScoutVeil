import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { signalMonitorApi } from "../api";

export const PRESS_PER_PAGE = 20;

export function useCompanySignals(competitorId: string) {
  const load = useCallback(
    () => signalMonitorApi.getCompanySummary({ competitorId }),
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load company news. Try again.");
  return { summary: data, ...rest };
}

/** `page` starts at 1. */
export function usePressMentions(competitorId: string, page: number) {
  const load = useCallback(
    () =>
      signalMonitorApi.listCompanyNews({
        competitorId,
        type: "press",
        limit: PRESS_PER_PAGE,
        offset: (page - 1) * PRESS_PER_PAGE,
      }),
    [competitorId, page]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load press mentions. Try again.");
  return { mentions: data?.items ?? [], total: data?.total ?? 0, ...rest };
}
