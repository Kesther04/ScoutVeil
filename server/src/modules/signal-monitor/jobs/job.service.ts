import type { JobPosting, Signal } from "@prisma/client";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import type { Department } from "../../../shared/constants/departments";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import { boardFromExternalId } from "./job.boards";
import { classifyJobs, isEnterpriseRole } from "./job.classifier";
import {
  jobRepository,
  type JobFilter,
  type JobPostingWithCompetitor,
  type NewPosting,
} from "./job.repository";
import { scrapeJobs } from "./job.scraper";
import { buildDepartmentMix, findSurges } from "./job.trends";
import type {
  DepartmentMixDTO,
  JobPostingDTO,
  JobPostingPageDTO,
  JobScrape,
  ScrapedJob,
} from "./job.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Past this many at once, one summary says more than a wall of entries. */
const MAX_SEPARATE_SIGNALS = 10;

/** A self-built page sometimes drops a link for a day. Its postings only
 *  count as closed when two daily scans in a row miss them. */
const PAGE_GRACE_MS = 36 * 60 * 60 * 1000;

export type JobScanResult =
  | Exclude<JobScrape, { outcome: "read" }>
  | {
      outcome: "read";
      source: string;
      url: string;
      open: number;
      added: number;
      removed: number;
    };

export const jobService = {
  async scanCompetitor(target: ScanTarget, isBaseline: boolean): Promise<JobScanResult> {
    const lastId = await jobRepository.latestExternalId(target.id);
    const scrape = await scrapeJobs(target.domain, lastId ? boardFromExternalId(lastId) : null);
    if (scrape.outcome !== "read") return scrape;

    const now = new Date();
    const { added, removed, signals } = await saveScrape(target, scrape, isBaseline, now);
    if (!isBaseline) {
      const surges = await describeSurges(target, scrape.url, added, now);
      signals.push(...(await jobRepository.recordSignals(surges)));
      signals.forEach((signal) => signalDetected.emit(signal));
    }
    return {
      outcome: "read",
      source: scrape.source,
      url: scrape.url,
      open: scrape.jobs.length,
      added: added.length,
      removed: removed.length,
    };
  },

  async listPostings(
    filter: JobFilter,
    page: { limit: number; offset: number }
  ): Promise<JobPostingPageDTO> {
    const { items, total } = await jobRepository.list(filter, page);
    return { items: items.map(toDTO), total };
  },

  async getDepartmentMix(organizationId: string, competitorId?: string): Promise<DepartmentMixDTO> {
    return buildDepartmentMix(await jobRepository.listDates(organizationId, competitorId));
  },
};

/** Brings the stored postings in line with what the source lists now. */
async function saveScrape(
  target: ScanTarget,
  { source, url, jobs }: Extract<JobScrape, { outcome: "read" }>,
  isBaseline: boolean,
  now: Date
): Promise<{ added: JobPosting[]; removed: JobPosting[]; signals: Signal[] }> {
  const listed = new Map(jobs.map((job) => [job.externalId, job]));
  const stored = await jobRepository.listAll(target.id);
  const storedIds = new Set(stored.map((posting) => posting.externalId));

  const seen = stored.filter((posting) => listed.has(posting.externalId));
  let missing = stored.filter((p) => !p.removedAt && !listed.has(p.externalId));
  let fresh = [...listed.values()].filter((job) => !storedIds.has(job.externalId));

  // A company that switches job boards hasn't closed and reopened every role.
  for (const old of missing.filter((posting) => posting.source !== source)) {
    const twin = fresh.find((job) => sameRole(job, old));
    if (!twin) continue;
    await jobRepository.move(old.id, { ...twin, source });
    seen.push(old);
    fresh = fresh.filter((job) => job !== twin);
    missing = missing.filter((posting) => posting !== old);
  }

  const departments = await classifyJobs(fresh);
  const postings: NewPosting[] = fresh.map((job, index) => ({
    ...job,
    source,
    department: departments[index] ?? null,
  }));
  const removed = missing.filter(
    (posting) =>
      posting.source !== "careers_page" ||
      now.getTime() - posting.lastSeenAt.getTime() > PAGE_GRACE_MS
  );
  const { added, signals } = await jobRepository.applyScan(
    target,
    {
      fresh: postings,
      seenIds: seen.map((posting) => posting.id),
      removedIds: removed.map((posting) => posting.id),
    },
    { isBaseline, now },
    (created) => [
      ...describeGroup(target, url, created, "opened"),
      ...describeGroup(target, url, removed, "removed"),
    ]
  );
  await classifyLeftovers(seen, listed);
  return { added, removed, signals };
}

function sameRole(job: ScrapedJob, posting: JobPosting): boolean {
  const normalize = (value: string | null) => (value ?? "").toLowerCase().replace(/\W+/g, " ");
  return normalize(job.title) === normalize(posting.title);
}

/** Another go at postings an earlier scan couldn't sort. */
async function classifyLeftovers(
  seen: JobPosting[],
  listed: Map<string, ScrapedJob>
): Promise<void> {
  const unsorted = seen.filter((posting) => posting.department === null);
  const departments = await classifyJobs(
    unsorted.map(({ title, externalId }) => ({ title, team: listed.get(externalId)?.team ?? null }))
  );
  for (const [index, { id }] of unsorted.entries()) {
    const department = departments[index];
    if (department) await jobRepository.setDepartment(id, department);
  }
}

function describeGroup(
  target: ScanTarget,
  url: string,
  postings: JobPosting[],
  event: "opened" | "removed"
): RecordSignalInput[] {
  const verb = event === "opened" ? "New role" : "Role closed";
  const base = {
    competitorId: target.id,
    organizationId: target.organizationId,
    signalType: "JOB_POSTING",
    severity: "LOW",
    sourceTable: "job_postings",
  } as const;

  if (postings.length > MAX_SEPARATE_SIGNALS) {
    const plural = event === "opened" ? "new roles" : "roles closed";
    return [
      {
        ...base,
        severity: event === "opened" ? "MEDIUM" : "LOW",
        summary: `${postings.length} ${plural}, mostly in ${topDepartments(postings)}`,
        evidence: {
          event,
          count: postings.length,
          titles: postings.slice(0, 20).map((p) => p.title),
        },
        sourceUrl: url,
        sourceRef: postings[0]!.id,
        event: `${event}-batch`,
      },
    ];
  }
  return postings.map((posting) => ({
    ...base,
    summary: `${verb}: ${posting.title}${posting.location ? ` (${posting.location})` : ""}`,
    evidence: { event, title: posting.title, department: posting.department },
    sourceUrl: posting.url,
    sourceRef: posting.id,
    event,
  }));
}

function topDepartments(postings: JobPosting[]): string {
  const counts = new Map<string, number>();
  for (const { department } of postings) {
    const name = department ?? "unsorted roles";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([name, count]) => `${name} (${count})`)
    .join(" and ");
}

/** A department hiring far more than usual, reported once per spell. */
async function describeSurges(
  target: ScanTarget,
  url: string,
  added: JobPosting[],
  now: Date
): Promise<RecordSignalInput[]> {
  const growing = new Set(added.map((posting) => posting.department));
  if (growing.size === 0) return [];

  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  const all = await jobRepository.listAll(target.id);
  const inputs: RecordSignalInput[] = [];

  for (const { department, opened, usual } of findSurges(all, now)) {
    if (!growing.has(department)) continue;
    if (await jobRepository.hasSurgeSince(target.id, department, twoWeeksAgo)) continue;

    const recent = all.filter(
      (p) => p.department === department && p.postedAt && p.postedAt >= twoWeeksAgo
    );
    const enterprise = recent.filter((posting) => isEnterpriseRole(posting.title)).length;
    const detail = enterprise > 0 ? `, ${enterprise} of them enterprise` : "";
    inputs.push({
      competitorId: target.id,
      organizationId: target.organizationId,
      signalType: "JOB_POSTING",
      severity: enterprise >= 2 ? "HIGH" : "MEDIUM",
      summary: `Hiring surge in ${department}: ${opened} roles opened in two weeks${detail}`,
      evidence: {
        event: "surge",
        department,
        opened,
        usual: Math.round(usual * 10) / 10,
        enterprise,
        titles: recent.slice(0, 20).map((posting) => posting.title),
      },
      sourceUrl: url,
      sourceTable: "job_postings",
      sourceRef: added.find((posting) => posting.department === department)!.id,
      event: "surge",
    });
  }
  return inputs;
}

function toDTO(posting: JobPostingWithCompetitor): JobPostingDTO {
  return {
    id: posting.id,
    competitorId: posting.competitorId,
    competitorName: posting.competitor.name,
    title: posting.title,
    department: posting.department as Department | null,
    location: posting.location,
    url: posting.url,
    isEnterprise: isEnterpriseRole(posting.title),
    postedAt: posting.postedAt?.toISOString() ?? null,
    firstSeenAt: posting.scannedAt.toISOString(),
    removedAt: posting.removedAt?.toISOString() ?? null,
  };
}
