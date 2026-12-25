import type { ReactElement } from "react";
import { Server } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import ChangeHistoryTimeline from "../../signal-monitor/components/ChangeHistoryTimeline";
import { useChangeHistory } from "../../signal-monitor/hooks/useChangeHistory";
import { useDNSMonitor } from "../hooks/useDNSMonitor";
import type { DnsRecord } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

const RECORD_MEANINGS: Record<string, string> = {
  NS: "Who runs their DNS",
  MX: "Who handles their email",
  TXT: "Services they've verified the domain with",
  CAA: "Who may issue their certificates",
  CNAME: "What their www address points to",
  A: "Where the site is hosted",
  AAAA: "Where the site is hosted (IPv6)",
};

/** What changed, then the records behind it. */
export default function DNSChangeLog({ competitorId }: { competitorId: string }): ReactElement {
  const list = useDNSMonitor(competitorId);
  const changes = useChangeHistory({ competitorId, type: "dns", limit: 20 });

  return (
    <OsintListState
      list={list}
      icon={Server}
      emptyTitle="No DNS records yet"
      emptyDescription="Public DNS is read twice a day. It shows who hosts a site, who handles its email and which services it's connected to."
    >
      {changes.total > 0 && (
        <section className="mb-8">
          <h3 className="text-sm font-medium text-[#E4E2ED] mb-3">Changes</h3>
          <ChangeHistoryTimeline
            {...changes}
            onRetry={changes.refetch}
            hideCompetitor={Boolean(competitorId)}
          />
        </section>
      )}
      <section>
        <h3 className="text-sm font-medium text-[#E4E2ED] mb-3">Records</h3>
        <div className="grid gap-3 xl:grid-cols-2 items-start">
          {groupRecords(list.items).map(({ key, type, competitorName, records }) => (
            <article
              key={key}
              className="rounded-xl border border-white/10 bg-white/2 px-4 sm:px-5 py-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 mb-3">
                <h4 className="text-sm text-[#E4E2ED]">
                  {!competitorId && `${competitorName}: `}
                  {RECORD_MEANINGS[type] ?? type}
                  <span className="ml-2 font-mono text-xs text-[#94A3B8]">{type}</span>
                </h4>
                <OsintEvidenceBadge source="Public DNS" href={records[0].sourceUrl} />
              </div>
              <ul className="flex flex-col gap-2">
                {records.map((record) => (
                  <RecordRow key={record.id} record={record} />
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>
    </OsintListState>
  );
}

function RecordRow({ record }: { record: DnsRecord }): ReactElement {
  const { value, service, removedAt, firstSeenAt } = record;
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 text-sm">
      <span className={`min-w-0 break-all ${removedAt ? "text-[#94A3B8] line-through" : ""}`}>
        {service && <span className={removedAt ? "" : "text-[#E4E2ED]"}>{service} </span>}
        <span className="font-mono text-xs text-[#94A3B8]">{value}</span>
      </span>
      <span className="text-xs text-[#94A3B8] shrink-0">
        {removedAt ? `Gone since ${formatDate(removedAt)}` : `Since ${formatDate(firstSeenAt)}`}
      </span>
    </li>
  );
}

function groupRecords(records: DnsRecord[]) {
  const groups = new Map<
    string,
    { key: string; type: string; competitorName: string; records: DnsRecord[] }
  >();
  for (const record of records) {
    const key = `${record.competitorId}:${record.type}`;
    const { type, competitorName } = record;
    const group = groups.get(key) ?? { key, type, competitorName, records: [] };
    group.records.push(record);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => a.competitorName.localeCompare(b.competitorName));
}
