import type { ReactElement } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { useRealTimeAlerts } from "../hooks/useRealTimeAlerts";

/** Alerts that came in while the app was open. They stay until dismissed:
 *  there are few of them, and each one matters. */
export default function RealTimeAlertToast(): ReactElement {
  const { arrivals, dismiss } = useRealTimeAlerts();
  return (
    <div
      role="status"
      className="fixed z-40 bottom-4 right-4 left-4 sm:left-auto sm:w-96 flex flex-col gap-2 pointer-events-none"
    >
      {arrivals.map((alert) => (
        <div
          key={alert.id}
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/10 bg-[#12141D] shadow-2xl p-4"
        >
          <Link to="/app/alerts" onClick={() => dismiss(alert.id)} className="group min-w-0 flex-1">
            <span className="block text-xs text-[#F0B96B]">{alert.competitorName}</span>
            <span className="block text-sm text-[#E4E2ED] leading-relaxed mt-0.5 break-words line-clamp-3 group-hover:text-[#F0B96B] transition-colors">
              {alert.signal.summary}
            </span>
          </Link>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => dismiss(alert.id)}
            className="shrink-0 text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
