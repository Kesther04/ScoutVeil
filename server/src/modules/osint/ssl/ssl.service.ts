import type { SslCertificate } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { readCertificates } from "../subdomains/subdomain.certstream";
import { certificateSearchUrl } from "../subdomains/subdomain.service";
import { certificateStatus, findNewIssuers, findUnrenewed } from "./ssl.certmonitor";
import { sslRepository } from "./ssl.repository";
import type { CertificatePageDTO, SslScanReport } from "./ssl.types";

export const sslService = {
  /** Follows certificates through the public logs. Never connects to the
   *  competitor's site to look at the one in use. */
  async scanCompetitor(target: ScanTarget): Promise<SslScanReport> {
    const { read, isBaseline } = await readCertificates(target.id, "ssl-scan", target.domain);
    const now = new Date();
    const knownIssuers = await sslRepository.listIssuers(target.id);

    const { added, signals } = await sslRepository.applyScan(
      target,
      read.certificates,
      { isBaseline, now },
      (rows, forMainSite) => [
        ...describeNewIssuers(target, knownIssuers, rows, now),
        ...describeUnrenewed(target, forMainSite, now),
      ]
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

  async listCertificates(
    filter: { organizationId: string; competitorId?: string | undefined; includeExpired: boolean },
    page: { limit: number; offset: number }
  ): Promise<CertificatePageDTO> {
    const now = new Date();
    const { items, total } = await sslRepository.list(filter, now, page);
    return {
      total,
      items: items.map((row) => ({
        id: row.id,
        competitorId: row.competitorId,
        competitorName: row.competitor.name,
        subject: row.subject,
        issuer: row.issuer,
        dnsNames: row.dnsNames,
        issuedAt: row.issuedAt?.toISOString() ?? null,
        expiresAt: row.expiresAt?.toISOString() ?? null,
        status: certificateStatus(row, now),
        detectedAt: row.detectedAt.toISOString(),
        sourceUrl: certificateSearchUrl(
          (row.subject ?? row.dnsNames[0] ?? row.competitor.domain).replace(/^\*\./, "")
        ),
      })),
    };
  },
};

function baseSignal(target: ScanTarget, certificate: SslCertificate, now: Date) {
  return {
    organizationId: target.organizationId,
    competitorId: target.id,
    signalType: "SSL",
    sourceLabel: "Certificate logs",
    sourceTable: "ssl_certificates",
    sourceRef: certificate.id,
    detectedAt: now,
  } as const;
}

function describeNewIssuers(
  target: ScanTarget,
  known: { issuer: string | null }[],
  added: SslCertificate[],
  now: Date
): RecordSignalInput[] {
  return [...findNewIssuers(known, added)].map(([issuer, certificate]) => {
    const hostname = certificate.dnsNames[0] ?? target.domain;
    return {
      ...baseSignal(target, certificate, now),
      severity: "LOW",
      summary: `First certificate from ${issuer}, for ${hostname}`,
      evidence: { issuer, dnsNames: certificate.dnsNames.slice(0, 20) },
      sourceUrl: certificateSearchUrl(hostname.replace(/^\*\./, "")),
      event: "issuer",
    };
  });
}

function describeUnrenewed(
  target: ScanTarget,
  forMainSite: SslCertificate[],
  now: Date
): RecordSignalInput[] {
  const certificate = findUnrenewed(target.domain, forMainSite, now);
  if (!certificate?.expiresAt) return [];
  const day = certificate.expiresAt.toISOString().slice(0, 10);
  return [
    {
      ...baseSignal(target, certificate, now),
      severity: "MEDIUM",
      summary: `The certificate for ${target.domain} expires on ${day} and no new one has been issued`,
      evidence: { expiresAt: certificate.expiresAt.toISOString() },
      sourceUrl: certificateSearchUrl(target.domain),
      event: "expiring",
    },
  ];
}
