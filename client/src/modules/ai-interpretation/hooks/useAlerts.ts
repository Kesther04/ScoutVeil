import { useCallback, useEffect } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { aiApi } from "../api";
import { useRealTimeAlerts } from "./useRealTimeAlerts";

export function useAlerts({ page, limit }: { page: number; limit: number }) {
  const { version } = useRealTimeAlerts();
  const load = useCallback(
    () => aiApi.listAlerts({ limit, offset: (page - 1) * limit }),
    [page, limit]
  );
  const { data, refetch, ...rest } = useAsyncData(load, "Couldn't load your alerts. Try again.");
  useEffect(() => {
    if (version > 0) refetch();
  }, [version, refetch]);
  return { alerts: data?.items ?? [], total: data?.total ?? 0, refetch, ...rest };
}
