import { Worker, type Job } from "bullmq";
import { scraperConfig } from "../../config/scraper";
import { runWithLogContext } from "../../shared/utils/log-context";
import { logger } from "../../shared/utils/logger";
import { activeScanTypes } from "../jobs";
import { runScanJob } from "../jobs/scan-runner";
import { createRedisErrorLogger, queuePrefix, redisConnection } from "./connection";
import { scanQueues } from ".";

/** Starts a worker for each queue that has a scan implemented. */
export function startScanWorkers(): Worker[] {
  const queueNames = new Set(activeScanTypes.map((scanType) => scanQueues[scanType]().name));
  return [...queueNames].map((name) =>
    createWorker(name, runScanJob, { concurrency: scraperConfig.concurrency })
  );
}

export function createWorker<Data>(
  queueName: string,
  processor: (job: Job<Data>) => Promise<unknown>,
  options: { concurrency: number }
): Worker<Data> {
  const worker = new Worker<Data>(
    queueName,
    (job) => runWithLogContext({ queue: queueName, jobId: job.id }, () => processor(job)),
    {
      connection: redisConnection,
      prefix: queuePrefix,
      concurrency: options.concurrency,
    }
  );
  worker.on("error", createRedisErrorLogger(`Worker ${queueName}`));
  worker.on("stalled", (jobId) => {
    logger.warn("Job lost its worker and will be retried", { queue: queueName, jobId });
  });
  return worker;
}
