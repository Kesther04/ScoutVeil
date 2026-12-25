import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../../services/http";
import type { Alert } from "../types";
import SignalOrigin from "./SignalOrigin";

type AlertRowProps = {
  alert: Alert;
  onSetRead: (id: string, read: boolean) => Promise<void>;
};

export default function AlertRow({ alert, onSetRead }: AlertRowProps): ReactElement {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { id, read, signal, recommendation } = alert;

  const toggle = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSetRead(id, !read);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <li className="px-4 sm:px-5 py-4 flex items-start gap-3.5">
      <span
        className={`w-1.5 h-1.5 mt-2 rounded-full shrink-0 ${read ? "bg-transparent" : "bg-[#E8A64A]"}`}
      />
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm leading-relaxed break-words ${read ? "text-[#CBD5E1]" : "font-medium text-[#E4E2ED]"}`}
        >
          {!read && <span className="sr-only">Unread: </span>}
          {signal.summary}
        </p>
        {recommendation && (
          <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1 max-w-[90ch] break-words">
            <span className="text-[#E4E2ED]">{recommendation.title}.</span> {recommendation.detail}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-[#94A3B8]">
          <Link
            to={`/app/competitors/${alert.competitorId}`}
            className="text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
          >
            {alert.competitorName}
          </Link>
          <SignalOrigin signal={signal} />
          <button
            type="button"
            disabled={isSaving}
            onClick={toggle}
            className="hover:text-[#E4E2ED] transition-colors disabled:opacity-50"
          >
            {read ? "Mark as unread" : "Mark as read"}
          </button>
          {error && (
            <span role="alert" className="text-[#E85A4A]">
              {error}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
