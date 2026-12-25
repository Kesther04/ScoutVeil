import { useId, useState } from "react";
import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import Badge from "../../../../shared/components/Badge";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import { listChangeLabels, PAGE_LABELS } from "../../labels";
import type { WebsiteChange } from "../../types";
import WebsiteDiffViewer from "./WebsiteDiffViewer";

type WebsiteChangeCardProps = {
  change: WebsiteChange;
  /** Hide the competitor name, for pages that are about one competitor. */
  hideCompetitor?: boolean;
};

export default function WebsiteChangeCard({
  change,
  hideCompetitor = false,
}: WebsiteChangeCardProps): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  // With a single kind, the summary already says it
  const labels = listChangeLabels(change.changes);
  const isImportant = change.severity === "high" || change.severity === "critical";

  return (
    <article className="relative rounded-xl border border-white/10 bg-white/2 hover:bg-white/4 transition-colors">
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#94A3B8] mb-1.5">
            {!hideCompetitor && (
              <Link
                to={`/app/competitors/${change.competitorId}`}
                className="relative z-10 font-medium text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
              >
                {change.competitorName || change.competitorDomain}
              </Link>
            )}
            <span>{PAGE_LABELS[change.pageType]}</span>
            <time dateTime={change.detectedAt} title={new Date(change.detectedAt).toLocaleString()}>
              {formatRelativeDate(change.detectedAt)}
            </time>
            {isImportant && <span className="text-[#F0B96B]">Important</span>}
          </div>

          {/* The button's hit area covers the whole header */}
          <button
            type="button"
            onClick={() => setIsExpanded((value) => !value)}
            aria-expanded={isExpanded}
            aria-controls={detailsId}
            className="text-left text-sm text-[#E4E2ED] leading-relaxed break-words after:absolute after:inset-x-0 after:top-0 after:h-full after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#E8A64A]/60"
          >
            {change.summary}
          </button>

          {labels.length > 1 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {labels.map((label) => (
                <Badge key={label}>{label}</Badge>
              ))}
            </div>
          )}
        </div>

        <ChevronDown
          className={`w-4 h-4 mt-1 text-[#94A3B8] shrink-0 transition-transform ${
            isExpanded ? "rotate-180" : ""
          }`}
        />
      </div>

      {isExpanded && (
        <div id={detailsId} className="relative z-10 px-5 pb-5">
          <WebsiteDiffViewer change={change} />
        </div>
      )}
    </article>
  );
}
