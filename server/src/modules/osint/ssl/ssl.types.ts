export type SslScanReport = {
  outcome: "read" | "partial";
  source: string;
  position: string | null;
  certificates: number;
  added: number;
};

export type CertificateStatus = "valid" | "expiring" | "expired";

/** One bar on the certificate timeline. */
export interface CertificateDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  subject: string | null;
  issuer: string | null;
  dnsNames: string[];
  issuedAt: string | null;
  expiresAt: string | null;
  status: CertificateStatus;
  detectedAt: string;
  sourceUrl: string;
}

export interface CertificatePageDTO {
  items: CertificateDTO[];
  total: number;
}
