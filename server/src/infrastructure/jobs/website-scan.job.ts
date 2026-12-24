import { websiteService } from "../../modules/signal-monitor/website/website.service";
import type {
  PageScanResult,
  ScanTarget,
} from "../../modules/signal-monitor/website/website.types";
import { ScanError } from "./scan-error";

const READ_OUTCOMES = new Set<PageScanResult["outcome"]>(["baseline", "changed", "unchanged"]);

/** Problems that may be gone in a few minutes. Being blocked isn't one:
 *  coming straight back only makes it worse. */
const TRANSIENT_OUTCOMES = new Set<PageScanResult["outcome"]>([
  "timeout",
  "network",
  "http_error",
  "empty",
  "browser",
]);

/** Scans a competitor's pages. Counts as a success if at least one page could
 *  be read, since plenty of sites have no pricing page. */
export async function runWebsiteScan(target: ScanTarget): Promise<PageScanResult[]> {
  const results = await websiteService.scanCompetitor(target);
  if (results.some((result) => READ_OUTCOMES.has(result.outcome))) return results;

  const summary = results.map(({ pageType, outcome }) => `${pageType}: ${outcome}`).join(", ");
  const retryable = results.some((result) => TRANSIENT_OUTCOMES.has(result.outcome));
  throw new ScanError(`No page could be read (${summary})`, retryable, results);
}
