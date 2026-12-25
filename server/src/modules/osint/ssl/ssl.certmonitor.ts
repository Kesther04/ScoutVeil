import type { SslCertificate } from "@prisma/client";
import type { CertificateStatus } from "./ssl.types";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Renewals normally happen about 30 days ahead, so this late is unusual. */
const EXPIRING_MS = 7 * DAY_MS;

type Dated = Pick<SslCertificate, "expiresAt">;
type Named = Dated & Pick<SslCertificate, "dnsNames" | "id">;

export function certificateStatus({ expiresAt }: Dated, now: Date): CertificateStatus {
  if (!expiresAt) return "valid";
  const left = expiresAt.getTime() - now.getTime();
  if (left <= 0) return "expired";
  return left <= EXPIRING_MS ? "expiring" : "valid";
}

/** Authorities that issued something for this company for the first time, each
 *  with one of its certificates. A company that switches is usually moving
 *  its hosting or its CDN. */
export function findNewIssuers<T extends Pick<SslCertificate, "issuer">>(
  known: { issuer: string | null }[],
  added: T[]
): Map<string, T> {
  const seen = new Set(known.map(({ issuer }) => issuer));
  const found = new Map<string, T>();
  for (const certificate of added) {
    const { issuer } = certificate;
    if (issuer && !seen.has(issuer) && !found.has(issuer)) found.set(issuer, certificate);
  }
  return found;
}

/** The main site's certificate, when it's about to run out and no newer one
 *  has been issued. */
export function findUnrenewed<T extends Named>(
  domain: string,
  certificates: T[],
  now: Date
): T | null {
  const covering = certificates.filter(({ dnsNames }) => dnsNames.includes(domain));
  const latest = covering.reduce<T | null>(
    (best, item) => (!best || (item.expiresAt ?? 0) > (best.expiresAt ?? 0) ? item : best),
    null
  );
  return latest && certificateStatus(latest, now) === "expiring" ? latest : null;
}
