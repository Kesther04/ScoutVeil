import { osintSources } from "../../../infrastructure/http/osint-sources";
import { PublicSource, SourceError } from "../../../infrastructure/http/public-source";
import { logger } from "../../../shared/utils/logger";
import { RECORD_TYPES, type RecordChange, type RecordType } from "./dns.types";

/** Asks public resolvers, never the competitor's own nameservers. */

const TYPE_NUMBERS: Record<RecordType, number> = {
  A: 1,
  NS: 2,
  CNAME: 5,
  MX: 15,
  TXT: 16,
  AAAA: 28,
  CAA: 257,
};

type DnsAnswer = { Status: number; Answer?: { type: number; data: string }[] };

const NOERROR = 0;
const NXDOMAIN = 3;

/** Every record type of a domain. A type is null if it couldn't be read. */
export async function readRecords(domain: string): Promise<Record<RecordType, string[] | null>> {
  const answers = await Promise.all(
    RECORD_TYPES.map((type) => lookup(osintSources.googleDns, domain, type))
  );
  if (answers.every((answer) => answer === null)) {
    throw new SourceError(osintSources.googleDns.name, "unavailable", "no record could be read");
  }
  return Object.fromEntries(RECORD_TYPES.map((type, i) => [type, answers[i]])) as Record<
    RecordType,
    string[] | null
  >;
}

/** What's different from before, once a second resolver says the same. */
export async function findChange(
  domain: string,
  type: RecordType,
  before: string[],
  now: string[]
): Promise<RecordChange | null> {
  const changed = (records: string[]) => ({
    added: records.filter((value) => !before.includes(value)),
    removed: before.filter((value) => !records.includes(value)),
  });
  const first = changed(now);
  if (first.added.length === 0 && first.removed.length === 0) return null;

  const second = await lookup(osintSources.cloudflareDns, domain, type);
  if (!second) {
    // The next scan looks again
    logger.warn("Couldn't confirm a DNS change", { domain, type });
    return null;
  }
  const confirmed = changed(second);
  const added = first.added.filter((value) => confirmed.added.includes(value));
  const removed = first.removed.filter((value) => confirmed.removed.includes(value));
  return added.length || removed.length ? { type, before, added, removed } : null;
}

async function lookup(
  source: PublicSource,
  domain: string,
  type: RecordType
): Promise<string[] | null> {
  const isCloudflare = source === osintSources.cloudflareDns;
  // A domain's root can't have a CNAME, so that one is about its www host
  const name = type === "CNAME" ? `www.${domain}` : domain;
  try {
    const answer = await source.getJson<DnsAnswer>(isCloudflare ? "/dns-query" : "/resolve", {
      name,
      type,
    });
    // Anything else means the resolver couldn't tell, not that there's nothing
    if (answer.Status !== NOERROR && answer.Status !== NXDOMAIN) return null;
    const values = (answer.Answer ?? [])
      .filter((record) => record.type === TYPE_NUMBERS[type])
      .map((record) => normalizeRecord(type, record.data));
    return [...new Set(values)].sort();
  } catch (error) {
    if (error instanceof SourceError) return null;
    throw error;
  }
}

/** Resolvers format the same record differently. */
export function normalizeRecord(type: RecordType, data: string): string {
  switch (type) {
    case "TXT":
      // Long values are split into quoted parts: "abc" "def"
      return data.startsWith('"')
        ? data.slice(1).replace(/"$/, "").replace(/"\s+"/g, "").replace(/\\"/g, '"')
        : data;
    case "A":
      return data.split(".").slice(0, 2).join(".") + ".0.0/16";
    case "AAAA":
      return expandIpv6(data).slice(0, 2).join(":") + "::/32";
    case "MX":
      return stripDot(data.replace(/^\d+\s+/, "")) || "none";
    case "CAA":
      return normalizeCaa(data);
    default:
      return stripDot(data);
  }
}

const stripDot = (name: string) => name.toLowerCase().replace(/\.$/, "");

function expandIpv6(address: string): string[] {
  const [head = "", tail] = address.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  const gap = tail === undefined ? 0 : Math.max(0, 8 - start.length - end.length);
  return [...start, ...Array<string>(gap).fill("0"), ...end];
}

/** `0 issue "letsencrypt.org"`, or the same as raw bytes: `\# 22 00 05 69 …` */
function normalizeCaa(data: string): string {
  if (!data.startsWith("\\#")) {
    return data
      .replace(/^\d+\s+/, "")
      .replace(/"/g, "")
      .toLowerCase();
  }
  const bytes = Buffer.from(data.split(/\s+/).slice(2).join(""), "hex");
  const tagEnd = 2 + (bytes[1] ?? 0);
  return `${bytes.toString("latin1", 2, tagEnd)} ${bytes.toString("latin1", tagEnd)}`.toLowerCase();
}
