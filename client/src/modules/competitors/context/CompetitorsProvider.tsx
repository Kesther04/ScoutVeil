import { useCallback, useMemo, type ReactElement, type ReactNode } from "react";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { useOrganization } from "../../../shared/hooks/useOrganization";
import { competitorsApi } from "../api";
import type { CreateCompetitorPayload, UpdateCompetitorPayload } from "../types";
import { CompetitorsContext, type CompetitorsContextType } from "./competitorsContextValue";

/** One shared competitor list for the whole app shell, so adding one from the
 *  sidebar shows up on whichever page is open. */
export function CompetitorsProvider({ children }: { children: ReactNode }): ReactElement {
  const { data, isLoading, error, refetch } = useAsyncData(
    competitorsApi.list,
    "Couldn't load your competitors. Try refreshing."
  );
  const { organization } = useOrganization();

  const addCompetitor = useCallback(
    async (payload: CreateCompetitorPayload) => {
      const created = await competitorsApi.create(payload);
      refetch();
      return created;
    },
    [refetch]
  );

  const updateCompetitor = useCallback(
    async (id: string, payload: UpdateCompetitorPayload) => {
      const updated = await competitorsApi.update(id, payload);
      refetch();
      return updated;
    },
    [refetch]
  );

  const removeCompetitor = useCallback(
    async (id: string) => {
      await competitorsApi.remove(id);
      refetch();
    },
    [refetch]
  );

  const value = useMemo<CompetitorsContextType>(
    () => ({
      competitors: data ?? [],
      isLoading,
      error,
      organization,
      addCompetitor,
      updateCompetitor,
      removeCompetitor,
      refetch,
    }),
    [
      data,
      isLoading,
      error,
      organization,
      addCompetitor,
      updateCompetitor,
      removeCompetitor,
      refetch,
    ]
  );

  return <CompetitorsContext.Provider value={value}>{children}</CompetitorsContext.Provider>;
}
