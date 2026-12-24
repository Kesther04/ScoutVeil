import { defineQueue } from "./connection";
import type { ScanJobData } from "./scan-job.types";

export const getWebsiteScanQueue = defineQueue<ScanJobData>("website-scan");
