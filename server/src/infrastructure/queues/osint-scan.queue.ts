import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

/** Everything in modules/osint. All are light lookups against public registries,
 *  so they share one queue and are told apart by job name. */
export const getOsintScanQueue = defineQueue<ScanJobData>("osint-scan");
