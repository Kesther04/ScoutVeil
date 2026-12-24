import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

export const getJobScanQueue = defineQueue<ScanJobData>("job-scan");
