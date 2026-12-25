import type { ReactElement } from "react";
import { Radar } from "lucide-react";
import EmptyState from "../../../shared/components/EmptyState";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { formatDay } from "../../../shared/utils/formatDate";
import type { HistoryEntry } from "../types";
import HistoryEntryRow from "./HistoryEntryRow";

type ChangeHistoryTimelineProps = {
  /** Newest first. */
  entries: HistoryEntry[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  hideCompetitor?: boolean;
  /** Changes the empty message: nothing matching isn't nothing found. */
  isFiltered?: boolean;
};

export default function ChangeHistoryTimeline({
  entries,
  isLoading,
  error,
  onRetry,
  hideCompetitor = false,
  isFiltered = false,
}: ChangeHistoryTimelineProps): ReactElement {
  if (isLoading) return <Loader label="Loading change history" />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (entries.length === 0) {
    return isFiltered ? (
      <EmptyState
        icon={Radar}
        title="Nothing matches these filters"
        description="Try other words, another type or a wider range of dates."
      />
    ) : (
      <EmptyState
        icon={Radar}
        title="No changes yet"
        description="The first scan records how things are now. Anything that changes after that is logged here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {groupByDay(entries).map(({ day, entries: dayEntries }) => (
        <section key={day} aria-label={day}>
          <h4 className="text-xs font-medium text-[#94A3B8] mb-2">{day}</h4>
          <ol className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
            {dayEntries.map((entry) => (
              <HistoryEntryRow key={entry.id} entry={entry} hideCompetitor={hideCompetitor} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function groupByDay(entries: HistoryEntry[]): { day: string; entries: HistoryEntry[] }[] {
  const groups: { day: string; entries: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const day = formatDay(entry.detectedAt);
    const current = groups[groups.length - 1];
    if (current?.day === day) current.entries.push(entry);
    else groups.push({ day, entries: [entry] });
  }
  return groups;
}
