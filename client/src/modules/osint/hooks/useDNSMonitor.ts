import { osintApi } from "../api";
import type { DnsRecord, OsintPageOf } from "../types";
import { useOsintList } from "./useOsintList";

/** What's in place now, then what's gone. */
export function useDNSMonitor(competitorId: string) {
  return useOsintList<DnsRecord, OsintPageOf<DnsRecord>>(osintApi.listDnsRecords, {
    competitorId,
    pageSize: 100,
    what: "DNS records",
  });
}
