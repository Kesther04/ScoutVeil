import type { Prisma } from "@prisma/client";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import type { ScanType } from "../../shared/constants/scanIntervals";
import { runJobPostingScan } from "./job-posting-scan.job";
import { runSslScan } from "./ssl-scan.job";
import { runSubdomainScan } from "./subdomain-scan.job";
import { runWebsiteScan } from "./website-scan.job";

type ScanProcessor = (target: ScanTarget) => Promise<Prisma.InputJsonValue>;

/** The scans that exist so far. Adding one here is all it takes: it gets a
 *  worker, runs on its interval, and runs first thing for new competitors. */
export const scanProcessors: Partial<Record<ScanType, ScanProcessor>> = {
  "website-scan": runWebsiteScan,
  "job-posting-scan": runJobPostingScan,
  "subdomain-scan": runSubdomainScan,
  "ssl-scan": runSslScan,
};

export const activeScanTypes = Object.keys(scanProcessors) as ScanType[];
