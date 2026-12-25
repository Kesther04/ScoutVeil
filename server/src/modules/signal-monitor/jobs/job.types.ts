import type { Department } from "../../../shared/constants/departments";

export type JobSource = "greenhouse" | "lever" | "ashby" | "workable" | "careers_page";

/** An opening as its source lists it. */
export type ScrapedJob = {
  /** Stable for as long as the posting is up. */
  externalId: string;
  title: string;
  location: string | null;
  url: string;
  postedAt: Date | null;
  /** The company's own name for the team, when the source gives one. */
  team: string | null;
};

export type JobScrape =
  /** The list was read in full, so whatever isn't in it is closed. */
  | { outcome: "read"; source: JobSource; url: string; jobs: ScrapedJob[] }
  | { outcome: "no_careers_page" }
  /** There is a careers page, but no openings could be made out on it. */
  | { outcome: "unreadable"; url: string }
  | { outcome: "failed"; detail: string; retryable: boolean };

/** Exactly what the frontend's `JobPosting` type expects. */
export interface JobPostingDTO {
  id: string;
  competitorId: string;
  competitorName: string;
  title: string;
  department: Department | null;
  location: string | null;
  url: string;
  isEnterprise: boolean;
  /** When it went up. Null when it was already up as tracking began and the
   *  board doesn't say. */
  postedAt: string | null;
  firstSeenAt: string;
  removedAt: string | null;
}

export interface JobPostingPageDTO {
  items: JobPostingDTO[];
  total: number;
}

export interface DepartmentMixDTO {
  /** Open roles today, largest department first. */
  departments: { department: string; open: number; openedRecently: number }[];
  /** Open roles at the end of each week since tracking began. */
  weeks: { weekEnding: string; counts: Record<string, number> }[];
}
