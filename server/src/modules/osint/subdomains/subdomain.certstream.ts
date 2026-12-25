import { X509Certificate } from "crypto";
import { osintSources } from "../../../infrastructure/http/osint-sources";
import { SourceError } from "../../../infrastructure/http/public-source";
import { hasBaseline, lastReport } from "../../../infrastructure/jobs/scan-history";
import type { ScanType } from "../../../shared/constants/scanIntervals";
import { logger } from "../../../shared/utils/logger";
import type { Certificate, CertificateRead } from "./subdomain.types";

/** Certificate authorities must publish every certificate they issue. Reading
 *  those logs shows a company's hostnames without touching its servers. */

const PAGE_SIZE = 100;
const MAX_PAGES = 5;
const CACHE_MS = 10 * 60 * 1000;

type Issuance = {
  id: string;
  dns_names: string[];
  issuer: { name: string };
  not_before: string;
  not_after: string;
  cert: { data: string };
};

type CrtShRow = {
  issuer_name: string;
  common_name: string | null;
  name_value: string;
  not_before: string;
  not_after: string;
  serial_number: string;
};

/** The subdomain and certificate scans of a domain need the same answer at
 *  about the same time, and the free quota is small. */
const recent = new Map<string, { read: Promise<CertificateRead>; at: number }>();

/** Certificates logged since this scan last looked, or every current one the
 *  first time. */
export async function readCertificates(
  competitorId: string,
  scanType: ScanType,
  domain: string
): Promise<{ read: CertificateRead; isBaseline: boolean }> {
  const { certSpotter, crtSh } = osintSources;
  const previous = await lastReport(competitorId, scanType, certSpotter.name);
  const position = typeof previous?.position === "string" ? previous.position : null;

  const read = await shareRecent(`${domain}|${position ?? ""}`, () => search(domain, position));

  // Each log has gaps of its own. What crt.sh turns up on its first read may
  // be old, unless the more complete source has been read in full before.
  const hasRead = (source: string) => hasBaseline(competitorId, scanType, source);
  const isTracking = (await hasRead(certSpotter.name)) || (await hasRead(crtSh.name));
  const isBaseline = read.source === crtSh.name ? !isTracking : !(await hasRead(certSpotter.name));
  return { read, isBaseline };
}

async function search(domain: string, position: string | null): Promise<CertificateRead> {
  try {
    return await readCertSpotter(domain, position);
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    logger.info("Falling back to crt.sh", { domain, reason: error.message });
    try {
      return await readCrtSh(domain);
    } catch (fallbackError) {
      // Report whichever failure may pass, so the scan is tried again
      throw fallbackError instanceof SourceError && fallbackError.retryable ? fallbackError : error;
    }
  }
}

async function readCertSpotter(domain: string, after: string | null): Promise<CertificateRead> {
  const certificates: Certificate[] = [];
  let position = after;
  let isComplete = false;

  for (let page = 0; page < MAX_PAGES && !isComplete; page++) {
    let issuances: Issuance[];
    try {
      issuances = await osintSources.certSpotter.getJson<Issuance[]>(
        "/v1/issuances?expand=dns_names&expand=issuer&expand=cert",
        { domain, include_subdomains: "true", ...(position ? { after: position } : {}) }
      );
    } catch (error) {
      // Keep what earlier pages brought. The next scan goes on from there.
      if (page === 0) throw error;
      break;
    }
    if (!Array.isArray(issuances)) {
      throw new SourceError(osintSources.certSpotter.name, "invalid", "unexpected response");
    }
    certificates.push(...issuances.flatMap(fromIssuance));
    position = issuances[issuances.length - 1]?.id ?? position;
    isComplete = issuances.length < PAGE_SIZE;
  }
  return { source: osintSources.certSpotter.name, certificates, isComplete, position };
}

function fromIssuance(issuance: Issuance): Certificate[] {
  try {
    const x509 = new X509Certificate(Buffer.from(issuance.cert.data, "base64"));
    return [
      {
        serialNumber: normalizeSerial(x509.serialNumber),
        // Not friendly_name, which crt.sh has no match for
        issuer: readOrganization(issuance.issuer.name),
        commonName: /^CN=(.+)$/m.exec(x509.subject ?? "")?.[1] ?? issuance.dns_names[0] ?? null,
        names: issuance.dns_names,
        issuedAt: new Date(issuance.not_before),
        expiresAt: new Date(issuance.not_after),
      },
    ];
  } catch {
    return []; // One malformed certificate shouldn't cost the others
  }
}

async function readCrtSh(domain: string): Promise<CertificateRead> {
  const rows = await osintSources.crtSh.getJson<CrtShRow[]>("/", {
    q: domain,
    output: "json",
    exclude: "expired",
    deduplicate: "Y",
  });
  if (!Array.isArray(rows)) {
    throw new SourceError(osintSources.crtSh.name, "invalid", "unexpected response");
  }
  const certificates = rows.map((row) => ({
    serialNumber: normalizeSerial(row.serial_number),
    issuer: readOrganization(row.issuer_name),
    commonName: row.common_name,
    names: row.name_value.split("\n"),
    // Times are UTC, but don't say so
    issuedAt: new Date(`${row.not_before}Z`),
    expiresAt: new Date(`${row.not_after}Z`),
  }));
  // When it's behind, crt.sh answers "none" for domains that have plenty
  const isComplete = certificates.length > 0;
  return { source: osintSources.crtSh.name, certificates, isComplete, position: null };
}

/** Logs write the same number in different case and with different padding. */
const normalizeSerial = (serial: string) => serial.toLowerCase().replace(/^0+(?=.)/, "");

/** "C=US, O=\"Cloudflare, Inc.\", CN=..." → "Cloudflare, Inc." */
export function readOrganization(name: string): string | null {
  const match = /(?:^|,\s*)O=(?:"([^"]+)"|([^,]+))/.exec(name);
  return match?.[1] ?? match?.[2]?.trim() ?? null;
}

function shareRecent(key: string, load: () => Promise<CertificateRead>): Promise<CertificateRead> {
  const now = Date.now();
  for (const [oldKey, { at }] of recent) if (now - at > CACHE_MS) recent.delete(oldKey);

  const cached = recent.get(key);
  if (cached) return cached.read;
  const read = load();
  recent.set(key, { read, at: now });
  // A failure isn't an answer worth sharing with the next attempt
  read.catch(() => recent.delete(key));
  return read;
}

/** For tests, which change the logs between scans. */
export const forgetRecentCertificates = () => recent.clear();
