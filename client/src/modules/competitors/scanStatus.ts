import { formatRelativeDate } from "../../shared/utils/formatDate";
import type { Competitor, PageScanOutcome } from "./types";

const PAGE_LABELS = { homepage: "Homepage", pricing: "Pricing page", blog: "Blog" } as const;

/** Only outcomes the user should know about. */
const PROBLEMS: Partial<Record<PageScanOutcome, string>> = {
  blocked: "is behind bot protection, so it couldn't be read",
  not_found: "wasn't found",
  http_error: "returned an error",
  dns: "couldn't be reached. Check that the domain is right",
  network: "couldn't be reached",
  timeout: "took too long to load",
  empty: "had no readable text",
  unsafe: "points to a private address",
  browser: "couldn't be loaded",
};

export function isScanning(competitor: Competitor): boolean {
  const status = competitor.lastScan?.status;
  return competitor.status === "active" && (status === "queued" || status === "running");
}

/** Its first or next result can be here any moment. */
export function isWaitingForScan(competitor: Competitor): boolean {
  return competitor.status === "active" && (!competitor.lastScan || isScanning(competitor));
}

/** One line on when the site was last checked. */
export function describeLastScan(competitor: Competitor): string {
  if (competitor.status === "paused") return "Not being checked while paused";
  if (!competitor.lastScan) return "First check is about to start";
  if (isScanning(competitor)) return "Checking now";
  const when = formatRelativeDate(competitor.lastScan.at);
  return competitor.lastScan.status === "failed" ? `Last check failed ${when}` : `Checked ${when}`;
}

/** Plain-language problems from the last finished scan. */
export function listScanProblems(competitor: Competitor): string[] {
  if (!competitor.lastScan || isScanning(competitor)) return [];
  return competitor.lastScan.pages.flatMap(({ pageType, outcome }) => {
    // Plenty of sites simply have no blog
    if (pageType === "blog" && outcome === "not_found") return [];
    const problem = PROBLEMS[outcome];
    return problem ? [`${PAGE_LABELS[pageType]} ${problem}.`] : [];
  });
}
