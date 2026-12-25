import { useContext } from "react";
import { AlertsContext } from "../context/AlertsContext";

export function useRealTimeAlerts() {
  const context = useContext(AlertsContext);
  if (!context) throw new Error("useRealTimeAlerts must be used within an AlertsProvider");
  return context;
}
