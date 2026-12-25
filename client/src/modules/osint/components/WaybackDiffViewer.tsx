import { useId, useState } from "react";
import type { ReactElement } from "react";
import { Archive, ChevronDown } from "lucide-react";
import DiffText from "../../../shared/components/DiffText";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { formatDate } from "../../../shared/utils/formatDate";
import PricingPageSnapshot from "../../signal-monitor/components/website/PricingPageSnapshot";
import { PAGE_LABELS } from "../../signal-monitor/labels";
import { useArchivedVersions, useWaybackDiff } from "../hooks/useWaybackDiff";
import type { ArchivedVersion } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

/** How a competitor's pages looked before tracking began, version by version. */
export default function WaybackDiffViewer({
  competitorId,
}: {
  competitorId: string;
}): ReactElement {
  const list = useArchivedVersions(competitorId);
  return (
    <OsintListState
      list={list}
      icon={Archive}
      emptyTitle="No past versions"
      emptyDescription="The Internet Archive keeps copies of many websites. If it has any of this one from the past year, they're listed here."
    >
      <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
        {list.items.map((version) => (
          <VersionRow key={version.id} version={version} hideCompetitor={Boolean(competitorId)} />
        ))}
      </ul>
    </OsintListState>
  );
}

function VersionRow({
  version,
  hideCompetitor,
}: {
  version: ArchivedVersion;
  hideCompetitor: boolean;
}): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  const title = `${PAGE_LABELS[version.pageType]} on ${formatDate(version.capturedAt)}`;

  return (
    <li className="px-4 sm:px-5 py-3.5">
      {version.canCompare ? (
        <button
          type="button"
          onClick={() => setIsExpanded((value) => !value)}
          aria-expanded={isExpanded}
          aria-controls={detailsId}
          className="flex w-full items-start justify-between gap-3 text-left text-sm text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
        >
          {title}
          <ChevronDown
            aria-hidden
            className={`w-4 h-4 mt-0.5 shrink-0 text-[#94A3B8] transition-transform ${
              isExpanded ? "rotate-180" : ""
            }`}
          />
        </button>
      ) : (
        <p className="text-sm text-[#E4E2ED]">{title}</p>
      )}
      <p className={`text-sm mt-1 ${version.changeSummary ? "text-[#E4E2ED]" : "text-[#94A3B8]"}`}>
        {describe(version)}
      </p>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
        {!hideCompetitor && (
          <span className="text-xs text-[#E4E2ED]">{version.competitorName}</span>
        )}
        <OsintEvidenceBadge source="Web archive" href={version.snapshotUrl} />
      </div>
      {isExpanded && (
        <div id={detailsId} className="pt-4">
          <Comparison id={version.id} />
        </div>
      )}
    </li>
  );
}

function describe({ changeSummary, isRead, canCompare }: ArchivedVersion): string {
  if (changeSummary) return changeSummary;
  if (!isRead) return "Not read yet. You can open it in the archive.";
  return canCompare ? "No new prices, plans or headline" : "Nothing earlier to compare with";
}

/** Loaded when opened: it holds the text of two whole pages. */
function Comparison({ id }: { id: string }): ReactElement {
  const { comparison, isLoading, error, refetch } = useWaybackDiff(id);
  if (isLoading) return <Loader label="Comparing versions" />;
  if (error || !comparison) return <ErrorState message={error ?? ""} onRetry={refetch} />;

  const { before, after, lines, addedCount, removedCount } = comparison;
  return (
    <div className="flex flex-col gap-4">
      {(before.plans.length > 0 || after.plans.length > 0) && (
        <div className="flex flex-col sm:flex-row gap-3">
          <PricingPageSnapshot
            label="Before"
            tone="before"
            snapshot={before}
            comparedTo={after.plans}
          />
          <PricingPageSnapshot
            label="After"
            tone="after"
            snapshot={after}
            comparedTo={before.plans}
          />
        </div>
      )}
      <p className="text-xs text-[#94A3B8]">
        Compared with {formatDate(before.capturedAt)}: {addedCount} lines added, {removedCount}{" "}
        removed
      </p>
      {addedCount + removedCount > 0 && (
        <div className="max-h-96 overflow-y-auto">
          <DiffText lines={lines} />
        </div>
      )}
    </div>
  );
}
