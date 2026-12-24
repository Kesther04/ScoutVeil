import { useContext } from "react";
import { CompetitorsContext } from "../context/competitorsContextValue";

export function useCompetitors() {
  const context = useContext(CompetitorsContext);
  if (!context) throw new Error("useCompetitors must be used inside a CompetitorsProvider");
  return context;
}
