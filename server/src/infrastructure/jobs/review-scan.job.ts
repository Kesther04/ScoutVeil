import {
  reviewService,
  type ReviewScanResult,
} from "../../modules/signal-monitor/reviews/review.service";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import { ScanError } from "./scan-error";

/** Being turned away is a normal result here, not a failure: retrying is the
 *  last thing to do then. */
export async function runReviewScan(target: ScanTarget): Promise<ReviewScanResult> {
  const result = await reviewService.scanCompetitor(target);
  if (result.outcome === "failed") {
    throw new ScanError("No review site could be read", result.retryable, result);
  }
  return result;
}
