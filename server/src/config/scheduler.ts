import type { Worker } from "bullmq";
import { runSchedulerSweep } from "../infrastructure/jobs/scan-scheduler.job";
import { defineQueue } from "../infrastructure/queues/connection";
import { createWorker } from "../infrastructure/queues/workers";
import { SCHEDULER_SWEEP_MS } from "../shared/constants/scanIntervals";
import { logger } from "../shared/utils/logger";

const QUEUE_NAME = "scan-scheduler";
const getSchedulerQueue = defineQueue<Record<string, never>>(QUEUE_NAME);

/** Repeats the scheduler sweep through BullMQ rather than a local timer, so
 *  with several server instances each sweep still runs exactly once. */
export function initScheduler(): Worker {
  const worker = createWorker(QUEUE_NAME, runSchedulerSweep, { concurrency: 1 });
  worker.on("failed", (_job, error) => logger.error("Scheduler sweep failed", { error }));

  getSchedulerQueue()
    .upsertJobScheduler(
      "sweep",
      { every: SCHEDULER_SWEEP_MS },
      { name: "sweep", opts: { attempts: 1, removeOnComplete: 20, removeOnFail: 20 } }
    )
    .then(() => logger.info("Scan scheduler ready"))
    .catch((error) => logger.error("Couldn't start the scan scheduler", { error }));

  return worker;
}
