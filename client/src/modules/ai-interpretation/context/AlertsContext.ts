import { createContext } from "react";
import type { Alert } from "../types";

export type AlertsContextValue = {
  unread: number;
  /** Arrived while the app was open and not dismissed yet. */
  arrivals: Alert[];
  /** Changes whenever the list of alerts did. */
  version: number;
  dismiss: (id: string) => void;
  setRead: (id: string, read: boolean) => Promise<void>;
  markAllRead: () => Promise<void>;
};

export const AlertsContext = createContext<AlertsContextValue | null>(null);
