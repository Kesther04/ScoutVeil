import { useCallback, useId, useState } from "react";
import type { ReactElement } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Archive,
  Briefcase,
  Building2,
  ChevronDown,
  ExternalLink,
  FileText,
  Globe,
  Layers,
  LockKeyhole,
  MessageSquare,
  Network,
  Server,
  Star,
  type LucideIcon,
} from "lucide-react";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { useAsyncData } from "../../../shared/hooks/useAsyncData";
import { formatTime } from "../../../shared/utils/formatDate";
import OsintEvidenceBadge from "../../osint/components/OsintEvidenceBadge";
import { signalMonitorApi } from "../api";
import { describeSignalType } from "../labels";
import type { HistoryEntry, SignalType } from "../types";
import WebsiteDiffViewer from "./website/WebsiteDiffViewer";

const ICONS: Record<SignalType, LucideIcon> = {
  website: Globe,
  job_posting: Briefcase,
  review: Star,
  social: MessageSquare,
  company: Building2,
  subdomain: Network,
  ssl: LockKeyhole,
  dns: Server,
  whois: FileText,
  wayback: Archive,
  techstack: Layers,
};

/** Kinds found in public records, which say so. */
const OSINT_TYPES = new Set<SignalType>([
  "subdomain",
  "ssl",
  "dns",
  "whois",
  "wayback",
  "techstack",
]);

type HistoryEntryRowProps = {
  entry: HistoryEntry;
  hideCompetitor: boolean;
};

export default function HistoryEntryRow({
  entry,
  hideCompetitor,
}: HistoryEntryRowProps): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false);
  const detailsId = useId();
  // Opened from the search box
  const isTarget = useLocation().hash === `#${entry.id}`;
  const Icon = ICONS[entry.type];
  const isImportant = entry.severity === "high" || entry.severity === "critical";
  // Only website changes keep more than their summary says
  const canExpand = entry.type === "website";

  return (
    <li
      id={entry.id}
      className={`px-4 sm:px-5 py-3.5 ${isTarget ? "bg-[#E8A64A]/8 first:rounded-t-xl last:rounded-b-xl" : ""}`}
    >
      <div className="flex items-start gap-3.5">
        <Icon
          aria-hidden
          strokeWidth={1.75}
          className={`w-4 h-4 mt-0.5 shrink-0 ${isImportant ? "text-[#F0B96B]" : "text-[#94A3B8]"}`}
        />
        <div className="min-w-0 flex-1">
          {canExpand ? (
            <button
              type="button"
              onClick={() => setIsExpanded((value) => !value)}
              aria-expanded={isExpanded}
              aria-controls={detailsId}
              className="flex w-full items-start justify-between gap-3 text-left text-sm text-[#E4E2ED] leading-relaxed hover:text-[#F0B96B] transition-colors"
            >
              <span className="min-w-0 break-words">{entry.summary}</span>
              <ChevronDown
                className={`w-4 h-4 mt-1 shrink-0 text-[#94A3B8] transition-transform ${
                  isExpanded ? "rotate-180" : ""
                }`}
              />
            </button>
          ) : (
            <p className="text-sm text-[#E4E2ED] leading-relaxed break-words">{entry.summary}</p>
          )}

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[#94A3B8]">
            <time
              dateTime={entry.detectedAt}
              title={new Date(entry.detectedAt).toLocaleString()}
              className="tabular-nums"
            >
              {formatTime(entry.detectedAt)}
            </time>
            {!hideCompetitor && (
              <Link
                to={`/app/competitors/${entry.competitorId}`}
                className="text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
              >
                {entry.competitorName}
              </Link>
            )}
            <span>{describeSignalType(entry.type, entry.pageType)}</span>
            {isImportant && <span className="text-[#F0B96B]">Important</span>}
            {OSINT_TYPES.has(entry.type) && entry.source ? (
              <OsintEvidenceBadge source={entry.source} href={entry.sourceUrl} />
            ) : entry.sourceUrl ? (
              <a
                href={entry.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-[#E4E2ED] transition-colors"
              >
                {entry.source ?? "Source"}
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              entry.source && <span>{entry.source}</span>
            )}
          </div>

          {isExpanded && (
            <div id={detailsId} className="pt-4">
              <WebsiteChangeDetails id={entry.id} />
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

/** Loaded when opened: the full text of every change would make the list slow. */
function WebsiteChangeDetails({ id }: { id: string }): ReactElement {
  const load = useCallback(() => signalMonitorApi.getWebsiteChangeById(id), [id]);
  const { data, error, isLoading, refetch } = useAsyncData(load, "Couldn't load this change.");
  if (isLoading) return <Loader label="Loading change" />;
  if (error || !data) return <ErrorState message={error ?? ""} onRetry={refetch} />;
  return <WebsiteDiffViewer change={data} />;
}
