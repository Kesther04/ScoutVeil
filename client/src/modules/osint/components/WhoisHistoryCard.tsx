import type { ReactElement } from "react";
import { FileText } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import { useWhoisHistory } from "../hooks/useWhoisHistory";
import type { WhoisRecord } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

export default function WhoisHistory({ competitorId }: { competitorId: string }): ReactElement {
  const list = useWhoisHistory(competitorId);
  const byCompetitor = new Map<string, WhoisRecord[]>();
  for (const record of list.items) {
    byCompetitor.set(record.competitorId, [
      ...(byCompetitor.get(record.competitorId) ?? []),
      record,
    ]);
  }

  return (
    <OsintListState
      list={list}
      icon={FileText}
      emptyTitle="No registration details"
      emptyDescription="Registries are asked every three days. Some, such as those for .io and .co domains, don't publish any details."
    >
      <div className="grid gap-3 xl:grid-cols-2 items-start">
        {[...byCompetitor].map(([id, records]) => (
          <WhoisHistoryCard key={id} records={records} />
        ))}
      </div>
    </OsintListState>
  );
}

const FIELDS: [label: string, read: (record: WhoisRecord) => string | null][] = [
  ["Registrar", ({ registrar }) => registrar],
  ["Registered to", ({ registrantOrg }) => registrantOrg],
  ["Registered", ({ registeredAt }) => registeredAt && formatDate(registeredAt)],
  ["Expires", ({ expiresAt }) => expiresAt && formatDate(expiresAt)],
  ["Status", ({ status }) => status.join(", ") || null],
];

/** One domain's current registration, with what was different before. */
function WhoisHistoryCard({ records }: { records: WhoisRecord[] }): ReactElement {
  const [current] = records;
  const changes = records.slice(0, -1).map((after, index) => ({
    id: after.id,
    at: after.firstSeenAt,
    fields: FIELDS.map(([label, read]) => ({
      label,
      from: read(records[index + 1]),
      to: read(after),
    })).filter(({ from, to }) => from !== to),
  }));

  return (
    <article className="rounded-xl border border-white/10 bg-white/2 px-4 sm:px-5 py-4">
      <h3 className="text-sm font-medium text-[#E4E2ED] mb-3">{current.competitorName}</h3>
      <dl className="grid sm:grid-cols-[8rem_1fr] gap-x-4 sm:gap-y-2 text-sm">
        {FIELDS.map(([label, read]) => (
          <div key={label} className="contents">
            <dt className="text-[#94A3B8]">{label}</dt>
            <dd className="text-[#E4E2ED] mb-2 sm:mb-0 break-words">
              {read(current) ?? <span className="text-[#94A3B8]">Not published</span>}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-4 text-xs text-[#94A3B8]">
        <span>Last checked {formatDate(current.lastCheckedAt)}</span>
        <OsintEvidenceBadge source="Domain registry" href={current.sourceUrl} />
      </div>

      {changes.length > 0 && (
        <section className="mt-4 pt-4 border-t border-white/5">
          <h4 className="text-xs font-medium text-[#94A3B8] mb-2">Changes</h4>
          <ul className="flex flex-col gap-3">
            {changes.map(({ id, at, fields }) => (
              <li key={id} className="text-sm">
                <p className="text-xs text-[#94A3B8] mb-0.5">{formatDate(at)}</p>
                {fields.map(({ label, from, to }) => (
                  <p key={label} className="text-[#E4E2ED]">
                    {label}: <span className="text-[#94A3B8]">{from ?? "not published"}</span>, now{" "}
                    {to ?? "not published"}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
