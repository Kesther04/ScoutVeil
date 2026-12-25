import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

/** Social posts and company news. */
export const getSocialScanQueue = defineQueue<ScanJobData>("social-scan");
