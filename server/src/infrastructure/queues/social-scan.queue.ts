import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

export const getSocialScanQueue = defineQueue<ScanJobData>("social-scan");
