// src/config/scheduler.ts
import cron from "node-cron";
import { logger } from "../shared/utils/logger";
import { runWebsiteScanJob } from "../infrastructure/jobs/website-scan.job";

/** Daily website scan, 06:00 server time. v1 has exactly one scheduled
 *  job — more signal types get their own cron lines here as they ship,
 *  no need for a queue until there's real volume. */
export function initScheduler(): void {
  cron.schedule("0 6 * * *", async () => {
    logger.info("Scheduled website scan starting");
    try {
      await runWebsiteScanJob();
    } catch (error) {
      logger.error("Scheduled website scan failed", { error });
    }
  });

  logger.info("Scheduler initialized — website scan runs daily at 06:00");
}
