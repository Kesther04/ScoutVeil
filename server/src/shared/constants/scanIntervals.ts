const HOUR_MS = 60 * 60 * 1000;

/** How often each kind of scan repeats for a competitor. The key is the job
 *  name, and what ScanRun.jobName stores. Pages and DNS change quickly;
 *  reviews and certificates don't. */
export const SCAN_INTERVALS_MS = {
  "website-scan": 24 * HOUR_MS,
  "job-posting-scan": 24 * HOUR_MS,
  "review-scan": 72 * HOUR_MS,
  "social-scan": 12 * HOUR_MS,
  "company-scan": 24 * HOUR_MS,
  "subdomain-scan": 24 * HOUR_MS,
  "dns-scan": 12 * HOUR_MS,
  "ssl-scan": 72 * HOUR_MS,
  "whois-scan": 72 * HOUR_MS,
  "wayback-scan": 7 * 24 * HOUR_MS,
  "techstack-scan": 24 * HOUR_MS,
} as const;

export type ScanType = keyof typeof SCAN_INTERVALS_MS;

/** How often the scheduler looks for scans that are due. */
export const SCHEDULER_SWEEP_MS = 5 * 60 * 1000;

/** A scan still marked as running after this long has lost its worker. */
export const RUNNING_TIMEOUT_MS = 30 * 60 * 1000;

/** A scan still waiting after this long has lost its queue entry. */
export const PENDING_TIMEOUT_MS = 6 * HOUR_MS;
