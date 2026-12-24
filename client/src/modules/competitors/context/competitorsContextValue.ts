import { createContext } from "react";
import type { Organization } from "../../../shared/hooks/useOrganization";
import type { Competitor, CreateCompetitorPayload, UpdateCompetitorPayload } from "../types";

export type CompetitorsContextType = {
  competitors: Competitor[];
  isLoading: boolean;
  error: string | null;
  /** Null until loaded. Carries the plan's competitor limit. */
  organization: Organization | null;
  addCompetitor: (payload: CreateCompetitorPayload) => Promise<Competitor>;
  updateCompetitor: (id: string, payload: UpdateCompetitorPayload) => Promise<Competitor>;
  removeCompetitor: (id: string) => Promise<void>;
  refetch: () => void;
};

export const CompetitorsContext = createContext<CompetitorsContextType | undefined>(undefined);
