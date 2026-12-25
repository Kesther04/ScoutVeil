import { SourceError } from "../../../infrastructure/http/public-source";
import { fetchPage, type FetchedPage } from "../../../infrastructure/scraper/page-fetcher";
import { findLink, isOnSite, stripUrl } from "../../../shared/utils/siteLinks";
import { scrapeHomepage } from "../website/website.scraper";
import { fetchBoard, findBoard, type JobBoard } from "./job.boards";
import type { JobScrape, ScrapedJob } from "./job.types";

const CAREERS_LINK = {
  path: /^(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/(?:company\/|about\/)?(?:careers?|jobs|join-us|join|work-with-us|open-positions|open-roles)\/?$/i,
  text: /^(?:careers?|jobs|join us|join the team|we['’]re hiring!?|work (?:with|at) .{1,30}|open (?:roles|positions))\b/i,
};
const GUESSES = ["careers", "jobs"];

/** Finds and reads a competitor's openings. `knownBoard` is the hosted board
 *  used last time, which saves opening the site again. */
export async function scrapeJobs(domain: string, knownBoard: JobBoard | null): Promise<JobScrape> {
  if (knownBoard) {
    const result = await readBoard(knownBoard);
    // Gone from there: they may have moved, so look again from the start.
    if (result) return result;
  }

  const homepage = await scrapeHomepage(domain);
  if (!homepage.ok) {
    const retryable = ["timeout", "network", "http_error", "empty", "browser"];
    return {
      outcome: "failed",
      detail: `homepage: ${homepage.reason}`,
      retryable: retryable.includes(homepage.reason),
    };
  }

  const boardOnHomepage = findBoard(homepage.links.map((link) => link.url));
  if (boardOnHomepage) {
    const result = await readBoard(boardOnHomepage);
    if (result) return result;
  }

  const careers = await openCareersPage(domain, homepage);
  if (!careers) return { outcome: "no_careers_page" };
  if (!careers.ok) {
    return { outcome: "failed", detail: `careers page: ${careers.reason}`, retryable: true };
  }

  const board = findBoard([
    careers.finalUrl,
    ...careers.embeds,
    ...careers.links.map((link) => link.url),
  ]);
  if (board) {
    const result = await readBoard(board);
    if (result) return result;
  }
  return readCareersPage(careers);
}

/** Null when the board doesn't exist (any more). */
async function readBoard(board: JobBoard): Promise<JobScrape | null> {
  try {
    const jobs = await fetchBoard(board);
    return { outcome: "read", source: board.source, url: boardUrl(board), jobs };
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    if (error.reason === "not_found") return null;
    // Not falling back to reading the page: half a list would look like the
    // rest had been closed.
    return { outcome: "failed", detail: error.message, retryable: error.retryable };
  }
}

function boardUrl({ source, token }: JobBoard): string {
  const hosts = {
    greenhouse: "job-boards.greenhouse.io",
    lever: "jobs.lever.co",
    ashby: "jobs.ashbyhq.com",
    workable: "apply.workable.com",
  };
  return `https://${hosts[source]}/${encodeURIComponent(token)}`;
}

async function openCareersPage(domain: string, homepage: FetchedPage) {
  const homeHost = new URL(homepage.finalUrl).hostname;
  const linked = findLink(
    homepage.links.filter(({ url }) => isOnSite(url, domain, homeHost)),
    CAREERS_LINK
  );
  const candidates = linked ? [linked] : GUESSES.map((path) => `https://${homeHost}/${path}`);

  for (const url of candidates) {
    const page = await fetchPage(url);
    if (page.ok && new URL(page.finalUrl).pathname !== "/") return page;
    if (!page.ok && page.reason !== "not_found") return page;
  }
  return null;
}

const JOB_PATH = /\/(?:careers?|jobs?|positions?|openings?|vacanc(?:y|ies)|roles?|o|j)\/(.+)$/i;
const ROLE_WORD =
  /\b(?:engineer(?:ing manager)?|manager|director|lead|head|designer|developer|analyst|specialist|executive|representative|associate|scientist|architect|coordinator|intern|officer|counsel|recruiter|sourcer|writer|editor|marketer|consultant|administrator|accountant|assistant|partner|president|vp|sdr|bdr|technician|strategist|advocate|researcher|producer|controller|generalist|advisor|programmer|operator|trainer|clerk|buyer|planner|ceo|cto|cfo|cmo|coo)s?\b/i;
const NO_OPENINGS =
  /\b(?:no|not any|don['’]t have any) (?:open |current |available |job )*(?:positions|roles|openings|vacancies|jobs|opportunities)\b/i;

/** Reads openings from the links of a self-built careers page. */
export function readCareersPage(page: FetchedPage): JobScrape {
  const own = stripUrl(page.finalUrl).replace(/\/+$/, "");
  const jobs = new Map<string, ScrapedJob>();

  for (const link of page.links) {
    const url = stripUrl(link.url).replace(/\/+$/, "");
    const slug = new URL(url).pathname.match(JOB_PATH)?.[1];
    const lines = link.text
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean);
    const title = lines.find((line) => line.length <= 120 && ROLE_WORD.test(line));
    if (url === own || !slug || !title || jobs.has(url)) continue;

    const location = lines.find((line) => line !== title && /,|\bremote\b|\bhybrid\b/i.test(line));
    jobs.set(url, {
      externalId: `page:${url}`,
      title,
      location: location && location.length <= 80 ? location : null,
      url,
      postedAt: null,
      team: null,
    });
  }

  if (jobs.size === 0 && !NO_OPENINGS.test(page.text)) {
    return { outcome: "unreadable", url: page.finalUrl };
  }
  return { outcome: "read", source: "careers_page", url: page.finalUrl, jobs: [...jobs.values()] };
}
