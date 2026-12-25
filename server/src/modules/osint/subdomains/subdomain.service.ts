import type { Subdomain } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import { OSINT_SOURCES } from "../../../shared/constants/osintSources";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { readCertificates } from "./subdomain.certstream";
import { collectHosts, generatedPattern, readHint } from "./subdomain.hosts";
import {
  subdomainRepository,
  type SubdomainFilter,
  type SubdomainWithCompetitor,
} from "./subdomain.repository";
import type {
  CertifiedHost,
  SubdomainDTO,
  SubdomainPageDTO,
  SubdomainScanReport,
} from "./subdomain.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const NEW_FOR_MS = 14 * DAY_MS;

/** A host whose oldest known certificate is older than this isn't new, we
 *  just hadn't seen it. */
const RECENT_CERT_MS = 45 * DAY_MS;

/** Past this many at once, one summary says more than a wall of entries. */
const MAX_SEPARATE_SIGNALS = 10;

/** Some companies give every customer a hostname. The newest are enough. */
const MAX_NEW_HOSTS = 2_000;

export const subdomainService = {
  async scanCompetitor(target: ScanTarget): Promise<SubdomainScanReport> {
    const { read, isBaseline } = await readCertificates(target.id, "subdomain-scan", target.domain);
    const now = new Date();
    const known = await subdomainRepository.listAll(target.id);
    const knownByName = new Map(known.map((row) => [row.hostname, row]));

    const fresh: CertifiedHost[] = [];
    const renewed: (CertifiedHost & { id: string })[] = [];
    for (const host of collectHosts(target.domain, read.certificates)) {
      const row = knownByName.get(host.hostname);
      if (row) renewed.push({ id: row.id, ...mergeDates(row, host) });
      else fresh.push(host);
    }
    fresh.sort((a, b) => b.firstCertAt.getTime() - a.firstCertAt.getTime());

    const patterns = new Set(known.map(({ hostname }) => generatedPattern(hostname)));
    const isNews = ({ hostname, firstCertAt }: Subdomain) => {
      const pattern = generatedPattern(hostname);
      const isAnotherOfMany = pattern !== null && patterns.has(pattern);
      return (
        !isAnotherOfMany &&
        firstCertAt !== null &&
        now.getTime() - firstCertAt.getTime() < RECENT_CERT_MS
      );
    };

    const { added, signals } = await subdomainRepository.applyScan(
      target,
      { fresh: fresh.slice(0, MAX_NEW_HOSTS), renewed },
      { isBaseline, now },
      (rows) => describeNewHosts(target, rows.filter(isNews), now)
    );
    signals.forEach((signal) => signalDetected.emit(signal));

    return {
      outcome: read.isComplete ? "read" : "partial",
      source: read.source,
      position: read.position,
      certificates: read.certificates.length,
      added: added.length,
    };
  },

  async listSubdomains(
    filter: SubdomainFilter,
    page: { limit: number; offset: number }
  ): Promise<SubdomainPageDTO> {
    const isNewSince = new Date(Date.now() - NEW_FOR_MS);
    const { items, ...counts } = await subdomainRepository.list(filter, isNewSince, page);
    return { items: items.map((row) => toDTO(row, isNewSince)), ...counts };
  },
};

function mergeDates(row: Subdomain, host: CertifiedHost): CertifiedHost {
  const { firstCertAt, certExpiresAt } = row;
  return {
    hostname: row.hostname,
    firstCertAt: firstCertAt && firstCertAt < host.firstCertAt ? firstCertAt : host.firstCertAt,
    certExpiresAt:
      certExpiresAt && certExpiresAt > host.certExpiresAt ? certExpiresAt : host.certExpiresAt,
  };
}

function describeNewHosts(target: ScanTarget, rows: Subdomain[], now: Date): RecordSignalInput[] {
  const [first] = rows;
  if (!first) return [];
  const base = {
    organizationId: target.organizationId,
    competitorId: target.id,
    signalType: "SUBDOMAIN",
    sourceLabel: "Certificate logs",
    sourceTable: "subdomains",
    detectedAt: now,
  } as const;
  const isNotable = ({ hostname }: Subdomain) =>
    readHint(hostname, target.domain)?.isNotable ?? false;

  if (rows.length > MAX_SEPARATE_SIGNALS) {
    // The telling names first, since only a few are listed
    const sorted = [...rows.filter(isNotable), ...rows.filter((row) => !isNotable(row))];
    const names = sorted.slice(0, 3).map(({ hostname }) => hostname);
    return [
      {
        ...base,
        severity: rows.some(isNotable) ? "MEDIUM" : "LOW",
        summary: `${rows.length} new subdomains, including ${names.join(", ")}`,
        evidence: { hostnames: sorted.slice(0, 100).map(({ hostname }) => hostname) },
        sourceUrl: certificateSearchUrl(target.domain),
        sourceRef: first.id,
        event: "batch",
      },
    ];
  }

  return rows.map((row) => {
    const hint = readHint(row.hostname, target.domain);
    return {
      ...base,
      severity: hint?.isNotable ? "MEDIUM" : "LOW",
      summary: `New subdomain: ${row.hostname}${hint ? `, which looks like ${hint.meaning}` : ""}`,
      evidence: { hostname: row.hostname, ...(hint ? { hint: hint.meaning } : {}) },
      sourceUrl: certificateSearchUrl(row.hostname),
      sourceRef: row.id,
    };
  });
}

/** Where anyone can check a finding for themselves. */
export const certificateSearchUrl = (hostname: string) =>
  `${OSINT_SOURCES.crtSh.baseUrl}/?q=${encodeURIComponent(hostname)}`;

function toDTO(row: SubdomainWithCompetitor, isNewSince: Date): SubdomainDTO {
  return {
    id: row.id,
    competitorId: row.competitorId,
    competitorName: row.competitor.name,
    hostname: row.hostname,
    isNew: !row.isBaseline && row.firstSeenAt >= isNewSince,
    isActive: row.active,
    hint: readHint(row.hostname, row.competitor.domain)?.meaning ?? null,
    firstSeenAt: row.firstSeenAt.toISOString(),
    firstCertAt: row.firstCertAt?.toISOString() ?? null,
    certExpiresAt: row.certExpiresAt?.toISOString() ?? null,
    sourceUrl: certificateSearchUrl(row.hostname),
  };
}
