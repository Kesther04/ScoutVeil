import type { DiffLine } from "../../shared/utils/diff";
import type { PricingPlan } from "../signal-monitor/types";

/** What every OSINT finding carries: whose it is and where to check it. */
type Finding = {
  id: string;
  competitorId: string;
  competitorName: string;
  sourceUrl: string;
};

export type Subdomain = Finding & {
  hostname: string;
  /** Appeared after tracking began, within the last two weeks. */
  isNew: boolean;
  isActive: boolean;
  /** What the name suggests, e.g. "a customer login". */
  hint: string | null;
  firstSeenAt: string;
  firstCertAt: string | null;
  certExpiresAt: string | null;
};

export type DnsRecord = Finding & {
  type: string;
  value: string;
  service: string | null;
  firstSeenAt: string;
  removedAt: string | null;
};

export type Certificate = Finding & {
  subject: string | null;
  issuer: string | null;
  dnsNames: string[];
  issuedAt: string | null;
  expiresAt: string | null;
  status: "valid" | "expiring" | "expired";
  detectedAt: string;
};

export type WhoisRecord = Finding & {
  registrar: string | null;
  registrantOrg: string | null;
  registeredAt: string | null;
  expiresAt: string | null;
  status: string[];
  /** These details held from here... */
  firstSeenAt: string;
  /** ...until at least here. */
  lastCheckedAt: string;
};

export type TechStackEntry = Finding & {
  technology: string;
  category: string | null;
  source: string;
  firstSeenAt: string;
  removedAt: string | null;
};

export type ArchivedVersion = Omit<Finding, "sourceUrl"> & {
  pageType: "homepage" | "pricing";
  capturedAt: string;
  snapshotUrl: string;
  /** False when only its date and link are known so far. */
  isRead: boolean;
  headline: string | null;
  plans: PricingPlan[];
  changeSummary: string | null;
  canCompare: boolean;
};

export type Capture = {
  capturedAt: string;
  snapshotUrl: string;
  headline: string | null;
  plans: PricingPlan[];
};

export type ArchiveComparison = {
  before: Capture;
  after: Capture;
  addedCount: number;
  removedCount: number;
  lines: DiffLine[];
};

export type OsintPageOf<Item> = { items: Item[]; total: number };

export type OsintListParams = {
  /** Empty for all. */
  competitorId: string;
  limit: number;
  offset: number;
};
