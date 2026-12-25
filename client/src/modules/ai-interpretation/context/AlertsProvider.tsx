import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { aiApi } from "../api";
import type { Alert } from "../types";
import { AlertsContext } from "./AlertsContext";

const POLL_MS = 30_000;
const MAX_ARRIVALS = 3;

/** Asks for unread alerts now and then, so the bell and the pop-ups are up to
 *  date on every page. Not while the tab is in the background. */
export function AlertsProvider({ children }: { children: ReactNode }): ReactElement {
  const [unread, setUnread] = useState(0);
  const [arrivals, setArrivals] = useState<Alert[]>([]);
  const [version, setVersion] = useState(0);
  /** Null until the first answer: what was there before isn't an arrival. */
  const known = useRef<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    try {
      const page = await aiApi.listAlerts({ unread: true, limit: 20 });
      const before = known.current;
      const fresh = before ? page.items.filter(({ id }) => !before.has(id)) : [];
      known.current = new Set([...(before ?? []), ...page.items.map(({ id }) => id)]);
      setUnread(page.unread);
      if (fresh.length > 0) {
        setArrivals((current) => [...fresh, ...current].slice(0, MAX_ARRIVALS));
        setVersion((value) => value + 1);
      }
    } catch {
      // The next round tries again. The page itself shows its own errors.
    }
  }, []);

  useEffect(() => {
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    refreshIfVisible();
    const timer = setInterval(refreshIfVisible, POLL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  const dismiss = useCallback(
    (id: string) => setArrivals((current) => current.filter((alert) => alert.id !== id)),
    []
  );

  const setRead = async (id: string, read: boolean) => {
    await aiApi.setAlertRead(id, read);
    // One marked unread again isn't news
    known.current?.add(id);
    dismiss(id);
    setVersion((value) => value + 1);
    await refresh();
  };

  const markAllRead = async () => {
    await aiApi.markAllAlertsRead();
    setArrivals([]);
    setVersion((value) => value + 1);
    await refresh();
  };

  return (
    <AlertsContext.Provider value={{ unread, arrivals, version, dismiss, setRead, markAllRead }}>
      {children}
    </AlertsContext.Provider>
  );
}
