import { PublicSource } from "../../../infrastructure/http/public-source";
import type { JobSource, ScrapedJob } from "./job.types";

/** A company's page on a hosted job board. */
export type JobBoard = { source: Exclude<JobSource, "careers_page">; token: string };

const TOKEN = "([a-z0-9][a-z0-9_.-]{0,80})";

/** How each board appears in links, iframes and scripts on a careers page. */
const PATTERNS: [JobBoard["source"], RegExp][] = [
  [
    "greenhouse",
    new RegExp(
      `^https://(?:boards|job-boards)(?:\\.eu)?\\.greenhouse\\.io/(?:embed/job_board(?:/js)?\\?(?:.*&)?for=)?${TOKEN}`,
      "i"
    ),
  ],
  ["lever", new RegExp(`^https://jobs\\.lever\\.co/${TOKEN}`, "i")],
  ["ashby", new RegExp(`^https://jobs\\.ashbyhq\\.com/${TOKEN}`, "i")],
  ["workable", new RegExp(`^https://apply\\.workable\\.com/(?!j/|api/)${TOKEN}`, "i")],
];

export function findBoard(urls: string[]): JobBoard | null {
  for (const url of urls) {
    for (const [source, pattern] of PATTERNS) {
      const token = url.match(pattern)?.[1];
      if (token && token !== "embed") return { source, token: decodeURIComponent(token) };
    }
  }
  return null;
}

/** Posting ids start with their board, so the board can be read back from any
 *  stored posting. */
export function boardFromExternalId(externalId: string): JobBoard | null {
  const [source, token] = externalId.split(":");
  const isBoard = PATTERNS.some(([name]) => name === source);
  return isBoard && token ? { source: source as JobBoard["source"], token } : null;
}

const greenhouse = new PublicSource({
  name: "Greenhouse",
  baseUrl: "https://boards-api.greenhouse.io",
});
const lever = new PublicSource({ name: "Lever", baseUrl: "https://api.lever.co" });
const ashby = new PublicSource({ name: "Ashby", baseUrl: "https://api.ashbyhq.com" });
const workable = new PublicSource({ name: "Workable", baseUrl: "https://apply.workable.com" });

/** Lists every opening on a board through its public API, which is what the
 *  board's own page and embeds use. Throws a SourceError when it can't. */
export async function fetchBoard({ source, token }: JobBoard): Promise<ScrapedJob[]> {
  const slug = encodeURIComponent(token);
  const idOf = (id: string | number) => `${source}:${token}:${id}`;

  switch (source) {
    case "greenhouse": {
      type Job = {
        id: number;
        title: string;
        absolute_url: string;
        location?: { name?: string };
        first_published?: string;
      };
      const { jobs } = await greenhouse.getJson<{ jobs: Job[] }>(`/v1/boards/${slug}/jobs`);
      return jobs.map((job) => ({
        externalId: idOf(job.id),
        title: job.title.trim(),
        location: clean(job.location?.name),
        url: job.absolute_url,
        postedAt: toDate(job.first_published),
        team: null,
      }));
    }
    case "lever": {
      type Job = {
        id: string;
        text: string;
        hostedUrl: string;
        createdAt?: number;
        categories?: { team?: string; department?: string; location?: string };
      };
      const jobs = await lever.getJson<Job[]>(`/v0/postings/${slug}`, { mode: "json" });
      return jobs.map((job) => ({
        externalId: idOf(job.id),
        title: job.text.trim(),
        location: clean(job.categories?.location),
        url: job.hostedUrl,
        postedAt: toDate(job.createdAt),
        team: clean(job.categories?.department ?? job.categories?.team),
      }));
    }
    case "ashby": {
      type Job = {
        id: string;
        title: string;
        department?: string;
        team?: string;
        location?: string;
        jobUrl: string;
        publishedAt?: string;
        isListed?: boolean;
      };
      const { jobs } = await ashby.getJson<{ jobs: Job[] }>(`/posting-api/job-board/${slug}`);
      return jobs
        .filter((job) => job.isListed !== false)
        .map((job) => ({
          externalId: idOf(job.id),
          title: job.title.trim(),
          location: clean(job.location),
          url: job.jobUrl,
          postedAt: toDate(job.publishedAt),
          team: clean(job.team ?? job.department),
        }));
    }
    case "workable": {
      type Job = {
        shortcode: string;
        title: string;
        department?: string;
        url: string;
        published_on?: string;
        city?: string;
        country?: string;
      };
      const { jobs } = await workable.getJson<{ jobs: Job[] }>(`/api/v1/widget/accounts/${slug}`);
      return jobs.map((job) => ({
        externalId: idOf(job.shortcode),
        title: job.title.trim(),
        location: clean([job.city, job.country].filter(Boolean).join(", ")),
        url: job.url,
        postedAt: toDate(job.published_on),
        team: clean(job.department),
      }));
    }
  }
}

function clean(value: string | undefined): string | null {
  return value?.trim() || null;
}

function toDate(value: string | number | undefined): Date | null {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}
