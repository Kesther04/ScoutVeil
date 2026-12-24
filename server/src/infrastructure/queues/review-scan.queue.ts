import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

export const getReviewScanQueue = defineQueue<ScanJobData>("review-scan");
