import { jobService, type JobScanResult } from "../../modules/signal-monitor/jobs/job.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { ScanError } from "./scan-error";
import { hasBaseline } from "./scan-history";

/** A company without a careers page is a normal result, not a failure. */
export async function runJobPostingScan(target: ScanTarget): Promise<JobScanResult> {
  const isBaseline = !(await hasBaseline(target.id, "job-posting-scan"));
  const result = await jobService.scanCompetitor(target, isBaseline);
  if (result.outcome === "failed") {
    throw new ScanError(`Couldn't read openings (${result.detail})`, result.retryable, result);
  }
  return result;
}
