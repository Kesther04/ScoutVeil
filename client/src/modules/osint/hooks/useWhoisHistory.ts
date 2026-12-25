import { osintApi } from "../api";
import type { WhoisRecord, OsintPageOf } from "../types";
import { useOsintList } from "./useOsintList";

/** Every set of details a domain has had, newest first. */
export function useWhoisHistory(competitorId: string) {
  return useOsintList<WhoisRecord, OsintPageOf<WhoisRecord>>(osintApi.listRegistrations, {
    competitorId,
    pageSize: 50,
    what: "domain registrations",
  });
}
