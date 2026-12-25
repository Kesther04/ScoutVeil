import { useCallback } from "react";
import { osintApi } from "../api";
import type { Certificate, OsintListParams, OsintPageOf } from "../types";
import { useOsintList } from "./useOsintList";

export function useSSLMonitor(competitorId: string, includeExpired: boolean) {
  const fetchPage = useCallback(
    (params: OsintListParams) => osintApi.listCertificates({ ...params, includeExpired }),
    [includeExpired]
  );
  return useOsintList<Certificate, OsintPageOf<Certificate>>(fetchPage, {
    competitorId,
    pageSize: 25,
    what: "certificates",
  });
}
