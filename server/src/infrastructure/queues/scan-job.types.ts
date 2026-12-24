/** Every scan job carries the same payload. The competitor is loaded fresh
 *  when the job runs, because it may have been paused or removed since. */
export interface ScanJobData {
  scanRunId: string;
  competitorId: string;
  organizationId: string;
}
