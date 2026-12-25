/** Registration details. Only what's about the company and the domain: names,
 *  emails and phone numbers of people are never kept. */
export type Registration = {
  registrar: string | null;
  registrantOrg: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  /** e.g. "client transfer prohibited" */
  status: string[];
};

export type WhoisScanReport = {
  /** Some registries, such as .io and .co, don't publish any of this. */
  outcome: "read" | "not_available";
  changed: boolean;
};

export interface WhoisRecordDTO extends Registration {
  id: string;
  competitorId: string;
  competitorName: string;
  /** These details held from here... */
  firstSeenAt: string;
  /** ...until at least here. */
  lastCheckedAt: string;
  sourceUrl: string;
}
