import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import type { OsintListParams, OsintPageOf } from "../types";

export type OsintList<Item> = {
  items: Item[];
  total: number;
  isLoading: boolean;
  error: string | null;
  refetch: () => void;
  /** Starts at 1. Kept in the address. */
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
};

/** One page of an OSINT list. Pass a `fetchPage` that stays the same between
 *  renders: one from osintApi, or a useCallback. */
export function useOsintList<Item, Page extends OsintPageOf<Item>>(
  fetchPage: (params: OsintListParams) => Promise<Page>,
  options: { competitorId: string; pageSize: number; what: string }
): OsintList<Item> & { data: Page | null } {
  const { competitorId, pageSize, what } = options;
  const { params, setParams } = useQueryParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const load = useCallback(
    () => fetchPage({ competitorId, limit: pageSize, offset: (page - 1) * pageSize }),
    [fetchPage, competitorId, pageSize, page]
  );
  const { data, ...rest } = useAsyncData(load, `Couldn't load ${what}. Try again.`);
  return {
    ...rest,
    data,
    items: data?.items ?? [],
    total: data?.total ?? 0,
    page,
    pageSize,
    setPage: (value) => setParams({ page: String(value) }),
  };
}
