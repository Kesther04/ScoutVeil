import { signalDetected } from "../../../infrastructure/events/signal.events";
import { OSINT_SOURCES } from "../../../shared/constants/osintSources";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import type { OsintFilter, PageRequest } from "../osint.types";
import { describeChange, describeService } from "./dns.describe";
import { findChange, readRecords } from "./dns.monitor";
import { dnsRepository } from "./dns.repository";
import { RECORD_TYPES, type DnsRecordDTO, type DnsScanReport } from "./dns.types";

export const dnsService = {
  async scanCompetitor(target: ScanTarget): Promise<DnsScanReport> {
    const [records, known, typesRead] = await Promise.all([
      readRecords(target.domain),
      dnsRepository.listAll(target.id),
      dnsRepository.listTypesRead(target.id),
    ]);
    const now = new Date();
    const report: DnsScanReport = { outcome: "read", types: [], added: 0, removed: 0 };

    for (const type of RECORD_TYPES) {
      const current = records[type];
      if (!current) continue;
      report.types.push(type);

      const rows = known.filter(({ recordType }) => recordType === type);
      const before = rows.filter(({ removedAt }) => !removedAt).map(({ value }) => value);
      const isBaseline = !typesRead.has(type);
      const change = isBaseline
        ? {
            type,
            before,
            added: current.filter((value) => !before.includes(value)),
            removed: before.filter((value) => !current.includes(value)),
          }
        : await findChange(target.domain, type, before, current);
      if (!change) continue;

      const everSeen = new Set(rows.map(({ value }) => value));
      const findings = isBaseline ? [] : describeChange(change, everSeen);
      const signals = await dnsRepository.applyChange(target, change, now, (rowId) =>
        findings.map(({ summary, severity }, index) => ({
          organizationId: target.organizationId,
          competitorId: target.id,
          signalType: "DNS",
          severity,
          summary,
          evidence: { recordType: type, added: change.added, removed: change.removed },
          sourceLabel: "Public DNS",
          sourceUrl: lookupUrl(target.domain, type),
          sourceTable: "dns_records",
          sourceRef: rowId,
          event: `${change.added.length ? "changed" : "removed"}-${index}`,
          detectedAt: now,
        }))
      );
      signals.forEach((signal) => signalDetected.emit(signal));
      report.added += change.added.length;
      report.removed += change.removed.length;
    }
    return report;
  },

  async list(
    filter: OsintFilter,
    page: PageRequest
  ): Promise<{ items: DnsRecordDTO[]; total: number }> {
    const { items, total } = await dnsRepository.list(filter, page);
    return {
      total,
      items: items.map((row) => ({
        id: row.id,
        competitorId: row.competitorId,
        competitorName: row.competitor.name,
        type: row.recordType,
        value: row.value,
        service: describeService(row.recordType, row.value),
        firstSeenAt: row.changedAt.toISOString(),
        removedAt: row.removedAt?.toISOString() ?? null,
        sourceUrl: lookupUrl(row.competitor.domain, row.recordType),
      })),
    };
  },
};

/** Where anyone can check the record for themselves. */
function lookupUrl(domain: string, type: string): string {
  const url = new URL("/query", OSINT_SOURCES.googleDns.baseUrl);
  url.searchParams.set("name", type === "CNAME" ? `www.${domain}` : domain);
  url.searchParams.set("rr_type", type);
  return url.toString();
}
