import { useCallback } from "react";
import { osintApi } from "../api";
import type { OsintListParams, OsintPageOf, Subdomain } from "../types";
import { useOsintList } from "./useOsintList";

type SubdomainPage = OsintPageOf<Subdomain> & { newCount: number };

export function useSubdomains(competitorId: string, onlyNew: boolean, q: string) {
  const fetchPage = useCallback(
    (params: OsintListParams) => osintApi.listSubdomains({ ...params, onlyNew, q }),
    [onlyNew, q]
  );
  const { data, ...list } = useOsintList<Subdomain, SubdomainPage>(fetchPage, {
    competitorId,
    pageSize: 50,
    what: "subdomains",
  });
  return { ...list, newCount: data?.newCount ?? 0 };
}
