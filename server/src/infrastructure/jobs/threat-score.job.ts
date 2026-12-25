import type { Job, Worker } from "bullmq";
import { threatScoreService } from "../../modules/ai-interpretation/threat-score/threatscore.service";
import { logger } from "../../shared/utils/logger";
import {
  getThreatScoreQueue,
  THREAT_SCORE_QUEUE,
  type ThreatScoreJobData,
} from "../queues/threat-score.queue";
import { createWorker } from "../queues/workers";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Scores one competitor after new signals, or all of them once a day: a
 *  score has to go down again when nothing happens. */
export async function runThreatScoreJob({ data }: Pick<Job<ThreatScoreJobData>, "data">) {
  const ids = data.competitorId
    ? [data.competitorId]
    : await threatScoreService.listActiveCompetitorIds();
  for (const id of ids) await threatScoreService.recalculate(id);
}

export function startThreatScoreWorker(): Worker {
  const worker = createWorker(THREAT_SCORE_QUEUE, runThreatScoreJob, { concurrency: 2 });
  worker.on("failed", (_job, error) => logger.error("Threat scoring failed", { error }));
  getThreatScoreQueue()
    .upsertJobScheduler("daily", { every: DAY_MS }, { name: "all", data: {} })
    .catch((error) => logger.error("Couldn't schedule threat scoring", { error }));
  return worker;
}
