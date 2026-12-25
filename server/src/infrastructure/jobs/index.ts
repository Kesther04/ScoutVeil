import type { Prisma } from "@prisma/client";
import type { ScanTarget } from "../../modules/signal-monitor/website/website.types";
import type { ScanType } from "../../shared/constants/scanIntervals";
import { runCompanyScan } from "./company-scan.job";
import { runDnsScan } from "./dns-scan.job";
import { runJobPostingScan } from "./job-posting-scan.job";
import { runReviewScan } from "./review-scan.job";
import { runSocialScan } from "./social-scan.job";
import { runSslScan } from "./ssl-scan.job";
import { runSubdomainScan } from "./subdomain-scan.job";
import { runTechStackScan } from "./techstack-scan.job";
import { runWaybackScan } from "./wayback-scan.job";
import { runWebsiteScan } from "./website-scan.job";
import { runWhoisScan } from "./whois-scan.job";

type ScanProcessor = (target: ScanTarget) => Promise<Prisma.InputJsonValue>;

/** The scans that exist so far. Adding one here is all it takes: it gets a
 *  worker, runs on its interval, and runs first thing for new competitors. */
export const scanProcessors: Partial<Record<ScanType, ScanProcessor>> = {
  "website-scan": runWebsiteScan,
  "job-posting-scan": runJobPostingScan,
  "review-scan": runReviewScan,
  "social-scan": runSocialScan,
  "company-scan": runCompanyScan,
  "subdomain-scan": runSubdomainScan,
  "ssl-scan": runSslScan,
  "dns-scan": runDnsScan,
  "whois-scan": runWhoisScan,
  "wayback-scan": runWaybackScan,
  "techstack-scan": runTechStackScan,
};

export const activeScanTypes = Object.keys(scanProcessors) as ScanType[];
