export const RECORD_TYPES = ["NS", "MX", "TXT", "CAA", "CNAME", "A", "AAAA"] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** Which records came and went for one type. */
export type RecordChange = {
  type: RecordType;
  before: string[];
  added: string[];
  removed: string[];
};

export type DnsScanReport = {
  outcome: "read";
  /** The types that could be read. Each has its own baseline. */
  types: RecordType[];
  added: number;
  removed: number;
};

export interface DnsRecordDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  type: string;
  value: string;
  /** The service behind the record, when it's a known one. */
  service: string | null;
  firstSeenAt: string;
  removedAt: string | null;
  /** Where anyone can check it for themselves. */
  sourceUrl: string;
}
