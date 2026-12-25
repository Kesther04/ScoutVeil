import { logger } from "../../shared/utils/logger";
import { defineQueue } from "./connection";

/** Without a competitor: score all of them. */
export type ThreatScoreJobData = { competitorId?: string };

export const THREAT_SCORE_QUEUE = "threat-score";
export const getThreatScoreQueue = defineQueue<ThreatScoreJobData>(THREAT_SCORE_QUEUE);

/** One scan often finds several things at once, so the score waits a moment
 *  and is then calculated for all of them together. */
const DELAY_MS = 20_000;

/** Never throws: the daily run catches up on anything missed here. */
export async function enqueueThreatScore(competitorId: string): Promise<void> {
  try {
    await getThreatScoreQueue().add(
      "competitor",
      { competitorId },
      {
        delay: DELAY_MS,
        // A later signal restarts the wait and replaces the earlier job
        deduplication: { id: competitorId, ttl: DELAY_MS, extend: true, replace: true },
      }
    );
  } catch (error) {
    logger.warn("Couldn't queue a threat score", { competitorId, error });
  }
}
