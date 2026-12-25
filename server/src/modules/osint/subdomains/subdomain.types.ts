export type Certificate = {
  /** Lowercase hex, no padding. */
  serialNumber: string;
  issuer: string | null;
  commonName: string | null;
  names: string[];
  issuedAt: Date;
  expiresAt: Date;
};

export type CertificateRead = {
  source: string;
  certificates: Certificate[];
  /** False when there's more to read, or the answer can't be relied on. */
  isComplete: boolean;
  /** Where to continue next time. Null if the source has no such thing. */
  position: string | null;
};

/** One hostname with the dates of its certificates. */
export type CertifiedHost = { hostname: string; firstCertAt: Date; certExpiresAt: Date };

/** What a hostname suggests its owner is doing. */
export type HostHint = { meaning: string; isNotable: boolean };

export type SubdomainScanReport = {
  /** "partial" while there are older certificates left to read. */
  outcome: "read" | "partial";
  source: string;
  position: string | null;
  certificates: number;
  added: number;
};

export interface SubdomainDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  hostname: string;
  /** Appeared after tracking began, within the last two weeks. */
  isNew: boolean;
  /** Has a certificate that hasn't expired. */
  isActive: boolean;
  hint: string | null;
  firstSeenAt: string;
  firstCertAt: string | null;
  certExpiresAt: string | null;
  sourceUrl: string;
}

export interface SubdomainPageDTO {
  items: SubdomainDTO[];
  total: number;
  newCount: number;
}
