import { UnrecoverableError, type Job } from "bullmq";
import { prisma } from "../../shared/database";
import type { ScanType } from "../../shared/constants/scanIntervals";
import { runWithLogContext } from "../../shared/utils/log-context";
import { logger } from "../../shared/utils/logger";
import type { ScanJobData } from "../queues/scan-job.types";
import { scanProcessors } from ".";
import { SourceError } from "../http/public-source";
import { ScanError } from "./scan-error";

/** Runs one queued scan and keeps its ScanRun row in step, so what happened
 *  to every scan can be read from the database. */
export async function runScanJob(job: Job<ScanJobData>): Promise<void> {
  const { scanRunId, competitorId, organizationId } = job.data;
  const scanType = job.name as ScanType;
  const processor = scanProcessors[scanType];
  if (!processor) throw new UnrecoverableError(`No processor for ${scanType}`);

  const attempt = job.attemptsMade + 1;
  const claimed = await prisma.scanRun.updateMany({
    // RUNNING is allowed: it means the previous worker died mid-scan.
    where: { id: scanRunId, status: { in: ["PENDING", "RUNNING"] } },
    data: { status: "RUNNING", startedAt: new Date(), attempts: attempt },
  });
  if (claimed.count === 0) {
    logger.warn("Skipping a scan that was already closed", { scanRunId, scanType });
    return;
  }

  const target = await prisma.competitor.findFirst({
    where: { id: competitorId, organizationId, status: "ACTIVE" },
    select: { id: true, organizationId: true, domain: true },
  });
  if (!target) {
    // Removed or paused while waiting, so there's nothing to report.
    await prisma.scanRun.deleteMany({ where: { id: scanRunId } });
    return;
  }

  try {
    const details = await runWithLogContext({ scanType, domain: target.domain }, () =>
      processor(target)
    );
    await prisma.scanRun.updateMany({
      where: { id: scanRunId },
      data: { status: "SUCCESS", finishedAt: new Date(), errorMessage: null, details },
    });
    logger.info("Scan finished", { scanType, domain: target.domain, details });
  } catch (error) {
    const isFinal =
      attempt >= (job.opts.attempts ?? 1) || (error instanceof ScanError && !error.retryable);
    const message = error instanceof Error ? error.message : String(error);

    await prisma.scanRun.updateMany({
      where: { id: scanRunId },
      data: {
        status: isFinal ? "FAILED" : "PENDING",
        errorMessage: message.slice(0, 1_000),
        ...(isFinal ? { finishedAt: new Date() } : {}),
        ...(error instanceof ScanError ? { details: error.details } : {}),
      },
    });
    // A site that can't be read is part of the job. Anything else is a bug.
    const isExpected = error instanceof ScanError || error instanceof SourceError;
    logger[isFinal && !isExpected ? "error" : "warn"](
      isFinal ? "Scan failed" : "Scan failed, will retry",
      {
        scanType,
        domain: target.domain,
        attempt,
        error,
      }
    );
    throw isFinal ? new UnrecoverableError(message) : error;
  }
}
