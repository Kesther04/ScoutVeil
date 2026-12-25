import { logger } from "../../shared/utils/logger";
import { defineQueue } from "./connection";

export type AlertJobData = { competitorId: string };

export const ALERT_QUEUE = "alerts";
export const getAlertQueue = defineQueue<AlertJobData>(ALERT_QUEUE);

/** One scan can find several important things. Waiting a moment turns them
 *  into one email and one request to the language model. */
const DELAY_MS = 30_000;

/** Never throws. What's missed here goes out with the competitor's next
 *  alert, as long as that's within a day. */
export async function enqueueAlerts(competitorId: string): Promise<void> {
  try {
    await getAlertQueue().add(
      "competitor",
      { competitorId },
      {
        delay: DELAY_MS,
        // A later signal restarts the wait and replaces the earlier job
        deduplication: { id: competitorId, ttl: DELAY_MS, extend: true, replace: true },
      }
    );
  } catch (error) {
    logger.error("Couldn't queue alerts", { competitorId, error });
  }
}
