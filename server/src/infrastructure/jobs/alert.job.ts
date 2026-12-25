import type { Job, Worker } from "bullmq";
import { alertService } from "../../modules/ai-interpretation/alerts/alert.service";
import { logger } from "../../shared/utils/logger";
import { ALERT_QUEUE, type AlertJobData } from "../queues/alert.queue";
import { createWorker } from "../queues/workers";

export async function runAlertJob({ data }: Pick<Job<AlertJobData>, "data">): Promise<void> {
  await alertService.handleFindings(data.competitorId);
}

export function startAlertWorker(): Worker {
  // One at a time: two jobs for one competitor would tell people twice
  const worker = createWorker(ALERT_QUEUE, runAlertJob, { concurrency: 1 });
  worker.on("failed", (_job, error) => logger.error("Alerting failed", { error }));
  return worker;
}
