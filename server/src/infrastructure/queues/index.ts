import type { Queue } from "bullmq";
import type { ScanType } from "../../shared/constants/scanIntervals";
import { getJobScanQueue } from "./job-scan.queue";
import { getOsintScanQueue } from "./osint-scan.queue";
import { getReviewScanQueue } from "./review-scan.queue";
import type { ScanJobData } from "./scan-job.types";
import { getSocialScanQueue } from "./social-scan.queue";
import { getWebsiteScanQueue } from "./website-scan.queue";

/** Which queue each kind of scan goes through. Separate queues mean a backlog
 *  of slow browser scans never holds up a quick DNS lookup. */
export const scanQueues: Record<ScanType, () => Queue<ScanJobData>> = {
  "website-scan": getWebsiteScanQueue,
  "job-posting-scan": getJobScanQueue,
  "review-scan": getReviewScanQueue,
  "social-scan": getSocialScanQueue,
  "company-scan": getSocialScanQueue,
  "subdomain-scan": getOsintScanQueue,
  "dns-scan": getOsintScanQueue,
  "ssl-scan": getOsintScanQueue,
  "whois-scan": getOsintScanQueue,
  "wayback-scan": getOsintScanQueue,
  "techstack-scan": getOsintScanQueue,
};
