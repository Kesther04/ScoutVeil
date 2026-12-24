import { useCallback } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { competitorsApi } from "../api";

export function useCompetitor(id: string) {
  const load = useCallback(() => competitorsApi.getById(id), [id]);
  const { data, ...rest } = useAsyncData(load, "Couldn't load this competitor.");
  return { competitor: data, ...rest };
}
