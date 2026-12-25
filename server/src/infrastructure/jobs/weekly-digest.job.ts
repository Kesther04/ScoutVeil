import type { Job, Worker } from "bullmq";
import {
  digestService,
  lastWeek,
  periodUntil,
} from "../../modules/ai-interpretation/digest/digest.service";
import { logger } from "../../shared/utils/logger";
import {
  DIGEST_QUEUE,
  enqueueDigests,
  getDigestQueue,
  type DigestJobData,
} from "../queues/digest.queue";
import { createWorker } from "../queues/workers";

/** Mondays at 07:00 UTC, about the week that just ended. */
const SCHEDULE = "0 7 * * 1";

export async function runDigestJob({ data }: Pick<Job<DigestJobData>, "data">): Promise<void> {
  if (data.organizationId && data.periodEnd) {
    await digestService.generateForOrganization(
      data.organizationId,
      periodUntil(new Date(data.periodEnd)),
      { sendEmail: data.sendEmail ?? false }
    );
    return;
  }
  const periodEnd = lastWeek().end.toISOString();
  for (const organizationId of await digestService.listOrganizationsToBrief()) {
    const isQueued = await enqueueDigests({ organizationId, periodEnd, sendEmail: true });
    // Those already queued are skipped when the round is tried again
    if (!isQueued) throw new Error("Couldn't queue every digest");
  }
}

export function startDigestWorker(): Worker {
  // One at a time: every digest draws on the same model limits
  const worker = createWorker(DIGEST_QUEUE, runDigestJob, { concurrency: 1 });
  worker.on("failed", (_job, error) => logger.error("Digest failed", { error }));
  getDigestQueue()
    .upsertJobScheduler("weekly", { pattern: SCHEDULE, tz: "UTC" }, { name: "weekly", data: {} })
    .catch((error) => logger.error("Couldn't schedule the weekly digest", { error }));
  return worker;
}
