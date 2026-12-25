import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import { Globe, Plus } from "lucide-react";
import Badge from "../../../shared/components/Badge";
import { ThreatScoreBadge } from "../../ai-interpretation";
import { useAddCompetitor } from "../../competitors/hooks/useAddCompetitor";
import { describeSignalType } from "../../signal-monitor/labels";
import { formatRelativeDate } from "../../../shared/utils/formatDate";
import type { DashboardCompetitorRow } from "../types";

type CompetitorOverviewGridProps = {
  competitors: DashboardCompetitorRow[];
  /** False once the plan's limit is reached. */
  canAdd: boolean;
};

export default function CompetitorOverviewGrid({
  competitors,
  canAdd,
}: CompetitorOverviewGridProps): ReactElement {
  const openAddCompetitor = useAddCompetitor();
  // The biggest threat first, those without a score last
  const ranked = [...competitors].sort((a, b) => (b.threat?.score ?? -1) - (a.threat?.score ?? -1));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {ranked.map((c) => (
        <Link
          key={c.id}
          to={`/app/competitors/${c.id}`}
          className="rounded-xl border border-white/10 bg-white/2 hover:bg-white/4 transition-colors p-5 flex flex-col gap-3"
        >
          {/* The badge moves to its own line rather than cutting off the name */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 max-w-full items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4 text-[#94A3B8]" strokeWidth={1.75} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#E4E2ED] truncate">{c.name || c.domain}</p>
                {c.name && c.name !== c.domain && (
                  <p className="text-xs text-[#94A3B8] truncate">{c.domain}</p>
                )}
              </div>
            </div>
            {c.threat && <ThreatScoreBadge threat={c.threat} />}
          </div>

          {c.lastChangeAt ? (
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                {c.lastChangeType && (
                  <Badge tone="amber">
                    {describeSignalType(c.lastChangeType, c.lastChangePageType)}
                  </Badge>
                )}
                <span className="text-xs text-[#94A3B8]">{formatRelativeDate(c.lastChangeAt)}</span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed line-clamp-2">
                {c.lastChangeSummary}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#94A3B8]">No changes detected yet</p>
          )}
        </Link>
      ))}

      {canAdd && (
        <button
          type="button"
          onClick={openAddCompetitor}
          className="rounded-xl border border-dashed border-white/10 hover:border-[#E8A64A]/30 hover:bg-white/2 transition-colors p-5 flex flex-col items-center justify-center gap-2 text-[#94A3B8] hover:text-[#F0B96B] min-h-30"
        >
          <Plus className="w-4 h-4" />
          <span className="text-xs font-medium">Add competitor</span>
        </button>
      )}
    </div>
  );
}
