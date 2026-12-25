import { useState, type ReactElement } from "react";
import { Check, Undo2 } from "lucide-react";
import { Link } from "react-router-dom";
import { getErrorMessage } from "../../../services/http";
import Button from "../../../shared/components/Button";
import type { Recommendation } from "../types";
import SignalOrigin from "./SignalOrigin";

type ActionRecommendationCardProps = {
  recommendation: Recommendation;
  onSetDone: (id: string, isDone: boolean) => Promise<void>;
  hideCompetitor?: boolean;
};

/** Something to do, and what happened that makes it worth doing. */
export default function ActionRecommendationCard({
  recommendation,
  onSetDone,
  hideCompetitor = false,
}: ActionRecommendationCardProps): ReactElement {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { id, title, detail, actioned, signal, competitorId, competitorName } = recommendation;

  const toggle = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await onSetDone(id, !actioned);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <li className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#E4E2ED]">{title}</p>
        <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1 max-w-[90ch] break-words">
          {detail}
        </p>
        <p className="text-xs text-[#94A3B8] leading-relaxed mt-2 break-words">
          {!hideCompetitor && (
            <>
              <Link
                to={`/app/competitors/${competitorId}`}
                className="text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
              >
                {competitorName}
              </Link>
              {" · "}
            </>
          )}
          {signal.summary}
          {" · "}
          <SignalOrigin signal={signal} />
        </p>
        {error && (
          <p role="alert" className="text-xs text-[#E85A4A] mt-2">
            {error}
          </p>
        )}
      </div>
      <Button
        variant={actioned ? "ghost" : "secondary"}
        size="sm"
        isLoading={isSaving}
        onClick={toggle}
        className="self-start whitespace-nowrap"
      >
        {!isSaving &&
          (actioned ? <Undo2 className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />)}
        {actioned ? "Not done yet" : "Mark as done"}
      </Button>
    </li>
  );
}
