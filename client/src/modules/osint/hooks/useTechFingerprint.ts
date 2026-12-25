import { osintApi } from "../api";
import type { TechStackEntry, OsintPageOf } from "../types";
import { useOsintList } from "./useOsintList";

/** Tools in use now, by category, then those that were dropped. */
export function useTechFingerprint(competitorId: string) {
  return useOsintList<TechStackEntry, OsintPageOf<TechStackEntry>>(osintApi.listTechStack, {
    competitorId,
    pageSize: 200,
    what: "the tech stack",
  });
}
