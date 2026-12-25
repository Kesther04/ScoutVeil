import type { WhoisRecord } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import type { OsintFilter, PageRequest } from "../osint.types";
import { compareRegistrations, findExpiry } from "./whois.changes";
import { lookupRegistration } from "./whois.lookup";
import { whoisRepository } from "./whois.repository";
import type { Registration, WhoisRecordDTO, WhoisScanReport } from "./whois.types";

export const whoisService = {
  async scanCompetitor(target: ScanTarget): Promise<WhoisScanReport> {
    const found = await lookupRegistration(target.domain);
    if (!found) return { outcome: "not_available", changed: false };

    const now = new Date();
    const current = await whoisRepository.latest(target.id);
    const before = current && toRegistration(current);
    const after = before ? keepKnown(before, found) : found;
    const isSame = before !== null && JSON.stringify(before) === JSON.stringify(after);
    const expiry = findExpiry(after, now);
    const findings = [
      ...(before ? compareRegistrations(before, after) : []),
      ...(expiry ? [expiry] : []),
    ];

    const signals = await whoisRepository.save(
      target,
      after,
      { currentId: isSame ? current!.id : null, now },
      (rowId) =>
        findings.map(({ event, severity, summary }) => ({
          organizationId: target.organizationId,
          competitorId: target.id,
          signalType: "WHOIS",
          severity,
          summary,
          evidence: { before, after },
          sourceLabel: "Domain registry",
          sourceUrl: lookupUrl(target.domain),
          sourceTable: "whois_records",
          sourceRef: rowId,
          event,
          detectedAt: now,
        }))
    );
    signals.forEach((signal) => signalDetected.emit(signal));
    return { outcome: "read", changed: before !== null && !isSame };
  },

  async list(
    filter: OsintFilter,
    page: PageRequest
  ): Promise<{ items: WhoisRecordDTO[]; total: number }> {
    const { items, total } = await whoisRepository.list(filter, page);
    return {
      total,
      items: items.map((row) => ({
        id: row.id,
        competitorId: row.competitorId,
        competitorName: row.competitor.name,
        ...toRegistration(row),
        firstSeenAt: row.recordedAt.toISOString(),
        lastCheckedAt: row.checkedAt.toISOString(),
        sourceUrl: lookupUrl(row.competitor.domain),
      })),
    };
  },
};

/** Where anyone can check the registration for themselves. */
const lookupUrl = (domain: string) =>
  `https://lookup.icann.org/en/lookup?name=${encodeURIComponent(domain)}`;

function toRegistration(row: WhoisRecord): Registration {
  const extra = row.rawData as Partial<Registration> | null;
  return {
    registrar: row.registrar,
    registrantOrg: row.registrantOrg,
    registeredAt: extra?.registeredAt ?? null,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    status: extra?.status ?? [],
  };
}

/** A detail that's missing this time is carried over, so a later change is
 *  still compared with the last known value. */
function keepKnown(before: Registration, found: Registration): Registration {
  return {
    registrar: found.registrar ?? before.registrar,
    registrantOrg: found.registrantOrg ?? before.registrantOrg,
    registeredAt: found.registeredAt ?? before.registeredAt,
    expiresAt: found.expiresAt ?? before.expiresAt,
    status: found.status,
  };
}
