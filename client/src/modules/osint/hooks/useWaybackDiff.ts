import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { osintApi } from "../api";
import type { ArchivedVersion, OsintPageOf } from "../types";
import { useOsintList } from "./useOsintList";

/** Archived versions, newest first. */
export function useArchivedVersions(competitorId: string) {
  return useOsintList<ArchivedVersion, OsintPageOf<ArchivedVersion>>(
    osintApi.listArchivedVersions,
    { competitorId, pageSize: 50, what: "past versions" }
  );
}

/** One version next to the one before it. */
export function useWaybackDiff(id: string) {
  const load = useCallback(() => osintApi.compareVersions(id), [id]);
  const { data, ...rest } = useAsyncData(load, "Couldn't compare these versions.");
  return { comparison: data, ...rest };
}
