import type { ScanType } from "../../shared/constants/scanIntervals";
import { SourceError } from "../http/public-source";
import { ScanError } from "./scan-error";
import type { ScanReport } from "./scan-history";

/** Runs a scan against a public source, turning the source's failures into
 *  ones the queue knows how to retry. */
export async function runOsintScan<Report extends ScanReport>(
  scanType: ScanType,
  scan: () => Promise<Report>
): Promise<Report> {
  try {
    return await scan();
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    const details = { outcome: "failed", source: error.source, reason: error.reason };
    throw new ScanError(`${scanType}: ${error.message}`, error.retryable, details);
  }
}
