import type { ReactElement } from "react";
import { Layers } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import { useTechFingerprint } from "../hooks/useTechFingerprint";
import type { TechStackEntry } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

/** The tools a competitor uses, by what they're for. */
export default function TechStackFingerprint({
  competitorId,
}: {
  competitorId: string;
}): ReactElement {
  const list = useTechFingerprint(competitorId);
  const byCompetitor = new Map<string, TechStackEntry[]>();
  for (const entry of list.items) {
    byCompetitor.set(entry.competitorId, [...(byCompetitor.get(entry.competitorId) ?? []), entry]);
  }

  return (
    <OsintListState
      list={list}
      icon={Layers}
      emptyTitle="No tools recognised yet"
      emptyDescription="Analytics, payment, chat and other tools are recognised from what a public homepage loads, every day."
    >
      <div className="grid gap-3 xl:grid-cols-2 items-start">
        {[...byCompetitor].map(([id, entries]) => (
          <StackCard key={id} entries={entries} />
        ))}
      </div>
    </OsintListState>
  );
}

function StackCard({ entries }: { entries: TechStackEntry[] }): ReactElement {
  const inUse = entries.filter(({ removedAt }) => !removedAt);
  const dropped = entries.filter(({ removedAt }) => removedAt);
  const byCategory = new Map<string, TechStackEntry[]>();
  for (const entry of inUse) {
    const category = entry.category ?? "Other";
    byCategory.set(category, [...(byCategory.get(category) ?? []), entry]);
  }
  // One competitor's tools can come from two sources, if a key was added later
  const sources = new Map(entries.map(({ source, sourceUrl }) => [source, sourceUrl]));

  return (
    <article className="rounded-xl border border-white/10 bg-white/2 px-4 sm:px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
        <h3 className="text-sm font-medium text-[#E4E2ED]">{entries[0].competitorName}</h3>
        <span className="flex flex-wrap gap-3">
          {[...sources].map(([source, url]) => (
            <OsintEvidenceBadge key={source} source={source} href={url} />
          ))}
        </span>
      </div>
      <dl className="grid sm:grid-cols-[10rem_1fr] gap-x-4 sm:gap-y-2.5 text-sm">
        {[...byCategory].map(([category, tools]) => (
          <div key={category} className="contents">
            <dt className="text-[#94A3B8] first-letter:uppercase">{category}</dt>
            <dd className="text-[#E4E2ED] mb-2 sm:mb-0">
              {tools.map((tool, index) => (
                <span key={tool.id} title={`Since ${formatDate(tool.firstSeenAt)}`}>
                  {tool.technology}
                  {index < tools.length - 1 && ", "}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {dropped.length > 0 && (
        <p className="mt-4 pt-3 border-t border-white/5 text-sm text-[#94A3B8]">
          No longer used:{" "}
          {dropped
            .map(({ technology, removedAt }) => `${technology} (${formatDate(removedAt)})`)
            .join(", ")}
        </p>
      )}
    </article>
  );
}
