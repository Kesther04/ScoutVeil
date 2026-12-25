import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { signalMonitorApi } from "../api";
import type { JobStatus } from "../types";

export const JOBS_PER_PAGE = 25;

type Filters = {
  /** Empty for all. */
  competitorId: string;
  department: string;
  status: JobStatus;
  /** Starts at 1. */
  page: number;
};

export function useJobPostings({ competitorId, department, status, page }: Filters) {
  const load = useCallback(
    () =>
      signalMonitorApi.listJobPostings({
        competitorId,
        department,
        status,
        limit: JOBS_PER_PAGE,
        offset: (page - 1) * JOBS_PER_PAGE,
      }),
    [competitorId, department, status, page]
  );
  const { data, ...rest } = useAsyncData(load, "Couldn't load job postings. Try again.");
  return { postings: data?.items ?? [], total: data?.total ?? 0, ...rest };
}

export function useDepartmentMix(competitorId: string) {
  const load = useCallback(
    () => signalMonitorApi.getDepartmentMix({ competitorId }),
    [competitorId]
  );
  const { data, ...rest } = useAsyncData(
    load,
    "Couldn't load the department breakdown. Try again."
  );
  return { mix: data, ...rest };
}
