import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { signalMonitorApi } from "../api";
import type { ListWebsiteChangesParams } from "../types";

export function useWebsiteChanges(params?: ListWebsiteChangesParams) {
  const competitorId = params?.competitorId;
  const load = useCallback(
    () => signalMonitorApi.listWebsiteChanges(competitorId ? { competitorId } : undefined),
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load website changes. Try refreshing.");
  return { changes: data ?? [], ...rest };
}
