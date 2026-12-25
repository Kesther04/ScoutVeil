import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { startOfDay } from "../../../shared/utils/formatDate";
import { signalMonitorApi } from "../api";
import type { HistoryFilters } from "../types";

type Options = HistoryFilters & {
  limit: number;
  /** Starts at 1. */
  page?: number;
};

/** The evidence log across every kind of signal, newest first. */
export function useChangeHistory({
  competitorId = "",
  type = "",
  q = "",
  from = "",
  to = "",
  limit,
  page = 1,
}: Options) {
  const load = useCallback(
    () =>
      signalMonitorApi.listHistory({
        competitorId,
        type,
        q,
        from: startOfDay(from),
        // The last day counts in full, so stop at the start of the next one
        to: startOfDay(to, 1),
        limit,
        offset: (page - 1) * limit,
      }),
    [competitorId, type, q, from, to, limit, page]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load the change history. Try again.");
  return { entries: data?.items ?? [], total: data?.total ?? 0, ...rest };
}
