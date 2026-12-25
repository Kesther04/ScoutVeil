import type { Worker } from "bullmq";
import { initScheduler } from "../config/scheduler";
import { prisma } from "../shared/database";
import { logger } from "../shared/utils/logger";
import { flushMonitoring } from "./monitoring";
import { startAlertWorker } from "./jobs/alert.job";
import { startThreatScoreWorker } from "./jobs/threat-score.job";
import { startDigestWorker } from "./jobs/weekly-digest.job";
import { closeQueues } from "./queues/connection";
import { startScanWorkers } from "./queues/workers";

const SHUTDOWN_LIMIT_MS = 25_000;

export function startBackgroundWork(): Worker[] {
  const workers = [
    ...startScanWorkers(),
    startThreatScoreWorker(),
    startDigestWorker(),
    startAlertWorker(),
    initScheduler(),
  ];
  logger.info(`Workers started: ${workers.map((worker) => worker.name).join(", ")}`);
  return workers;
}

/** On a deploy or Ctrl+C, lets running scans finish before exiting. One that
 *  doesn't make it is picked up again by the next worker. */
export function handleShutdown(workers: Worker[], closeServer?: () => Promise<void>): void {
  let isShuttingDown = false;

  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info(`${signal} received, shutting down`);
    setTimeout(() => process.exit(1), SHUTDOWN_LIMIT_MS).unref();

    try {
      await closeServer?.();
      await Promise.all(workers.map((worker) => worker.close()));
      await closeQueues();
      await prisma.$disconnect();
      await flushMonitoring();
      process.exit(0);
    } catch (error) {
      logger.error("Shutdown failed", { error });
      await flushMonitoring();
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}
