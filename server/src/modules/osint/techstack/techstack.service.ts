import type { TechStackEntry } from "@prisma/client";
import { osintConfig } from "../../../config/osint";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import { SourceError } from "../../../infrastructure/http/public-source";
import { hasBaseline, lastReadAt } from "../../../infrastructure/jobs/scan-history";
import { OSINT_SOURCES } from "../../../shared/constants/osintSources";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import type { OsintFilter, PageRequest } from "../osint.types";
import { lookupBuiltWith } from "./techstack.builtwith";
import { fingerprint } from "./techstack.fingerprint";
import { techStackRepository } from "./techstack.repository";
import type { TechStackEntryDTO, TechStackScanReport, Technology } from "./techstack.types";

const DAY_MS = 24 * 60 * 60 * 1000;

const SCRIPTS = "Website scripts";
const BUILTWITH = OSINT_SOURCES.builtWith.name;

/** Every lookup costs a credit, and BuiltWith itself doesn't update daily. */
const BUILTWITH_INTERVAL_MS = 7 * DAY_MS;

/** Resources older than this say nothing about today. */
const MAX_RESOURCE_AGE_MS = 3 * DAY_MS;

/** Scripts load late or behind a consent banner, so one miss isn't a removal. */
const MISSES_BEFORE_REMOVED = 2;

const MAX_SEPARATE_SIGNALS = 8;

/** Tools that say something about how a company sells or charges. */
const NOTABLE_CATEGORIES = new Set(["payments", "payment", "sales", "experiments"]);

type Detected = { technologies: Technology[]; url: string };

export const techStackService = {
  /** Uses BuiltWith when there's a key for it. Without one, recognises tools
   *  from what the website scan already saw the pages load. */
  async scanCompetitor(target: ScanTarget): Promise<TechStackScanReport> {
    const source = osintConfig.builtWith.enabled ? BUILTWITH : SCRIPTS;
    const report = { outcome: "read" as const, source, found: 0, added: 0, removed: 0 };
    const now = new Date();

    if (source === BUILTWITH) {
      const last = await lastReadAt(target.id, "techstack-scan", source);
      if (last && now.getTime() - last.getTime() < BUILTWITH_INTERVAL_MS) {
        return { ...report, outcome: "skipped" };
      }
    }
    const { technologies, url } =
      source === BUILTWITH ? await readBuiltWith(target) : await readScripts(target, now);

    const isBaseline = !(await hasBaseline(target.id, "techstack-scan", source));
    const current = await techStackRepository.listCurrent(target.id, source);
    const names = new Set(technologies.map(({ name }) => name));
    const known = new Set(current.map(({ technology }) => technology));
    const absent = current.filter(({ technology }) => !names.has(technology));

    const added = technologies.filter(({ name }) => !known.has(name));
    const removed = absent.filter((row) => row.missedScans + 1 >= MISSES_BEFORE_REMOVED);

    const signals = await techStackRepository.applyScan(
      target,
      source,
      {
        added,
        seen: current.filter(({ technology }) => names.has(technology)).map(({ id }) => id),
        missed: absent.map(({ id }) => id),
        removed: removed.map(({ id }) => id),
      },
      now,
      (rows) =>
        isBaseline
          ? []
          : [
              ...describe(target, "added", rows, { source, url, now }),
              ...describe(target, "removed", removed, { source, url, now }),
            ]
    );
    signals.forEach((signal) => signalDetected.emit(signal));
    return { ...report, found: names.size, added: added.length, removed: removed.length };
  },

  async list(
    filter: OsintFilter,
    page: PageRequest
  ): Promise<{ items: TechStackEntryDTO[]; total: number }> {
    const { items, total } = await techStackRepository.list(filter, page);
    return {
      total,
      items: items.map((row) => ({
        id: row.id,
        competitorId: row.competitorId,
        competitorName: row.competitor.name,
        technology: row.technology,
        category: row.category,
        source: row.source,
        firstSeenAt: row.detectedAt.toISOString(),
        removedAt: row.removedAt?.toISOString() ?? null,
        sourceUrl:
          row.source === BUILTWITH
            ? builtWithUrl(row.competitor.domain)
            : `https://${row.competitor.domain}`,
      })),
    };
  },
};

async function readBuiltWith({ domain }: ScanTarget): Promise<Detected> {
  return {
    technologies: await lookupBuiltWith(domain),
    url: builtWithUrl(domain),
  };
}

const builtWithUrl = (domain: string) => `https://builtwith.com/${encodeURIComponent(domain)}`;

async function readScripts(target: ScanTarget, now: Date): Promise<Detected> {
  const pages = await techStackRepository.listResources(target.id);
  const homepage = pages.find(({ pageType }) => pageType === "homepage");
  const isFresh = homepage && now.getTime() - homepage.seenAt.getTime() < MAX_RESOURCE_AGE_MS;
  // For a new competitor, the website scan is usually still running
  // Nothing recorded means a snapshot from before scripts were kept. Reading it
  // as "uses nothing" would make every tool look new the next day.
  if (!homepage || !isFresh || homepage.resources.length === 0) {
    throw new SourceError(SCRIPTS, "unavailable", "no recent reading of the homepage's scripts");
  }
  // A page that couldn't be read lately still counts: its tools aren't gone
  return {
    technologies: fingerprint(pages.flatMap(({ resources }) => resources)),
    url: homepage.url,
  };
}

function describe(
  target: ScanTarget,
  event: "added" | "removed",
  rows: TechStackEntry[],
  context: { source: string; url: string; now: Date }
): RecordSignalInput[] {
  const [first] = rows;
  if (!first) return [];
  const isNotable = ({ category }: TechStackEntry) =>
    NOTABLE_CATEGORIES.has(category?.toLowerCase() ?? "");
  const verb = event === "added" ? "Started" : "Stopped";
  const base = {
    organizationId: target.organizationId,
    competitorId: target.id,
    signalType: "TECHSTACK",
    sourceLabel: context.source,
    sourceUrl: context.url,
    sourceTable: "tech_stack_entries",
    detectedAt: context.now,
  } as const;

  if (rows.length > MAX_SEPARATE_SIGNALS) {
    const names = [...rows.filter(isNotable), ...rows.filter((row) => !isNotable(row))].map(
      ({ technology }) => technology
    );
    return [
      {
        ...base,
        severity: rows.some(isNotable) ? "MEDIUM" : "LOW",
        summary: `${verb} using ${rows.length} tools, including ${names.slice(0, 3).join(", ")}`,
        evidence: { event, technologies: names },
        sourceRef: first.id,
        event: `${event}-batch`,
      },
    ];
  }
  return rows.map((row) => ({
    ...base,
    severity: isNotable(row) ? "MEDIUM" : "LOW",
    summary: `${verb} using ${row.technology}${row.category ? ` (${row.category.toLowerCase()})` : ""}`,
    evidence: { event, technology: row.technology, category: row.category },
    sourceRef: row.id,
    event,
  }));
}
