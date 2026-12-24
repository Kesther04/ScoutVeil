import { prisma } from "../../shared/database";
import type { ScanType } from "../../shared/constants/scanIntervals";
import { logger } from "../../shared/utils/logger";
import { scanQueues } from ".";

const ENQUEUE_TIMEOUT_MS = 5_000;

type EnqueueOptions = {
  competitorId: string;
  organizationId: string;
  scanType: ScanType;
  /** Someone is waiting to see the result, so it goes ahead of routine scans. */
  urgent?: boolean;
};

/** Queues one scan, unless the same scan is already waiting or running for
 *  that competitor. Returns whether it was queued. Never throws: if Redis is
 *  down the run is marked as never started, and the scheduler's next sweep
 *  picks it up again. */
export async function enqueueScan(options: EnqueueOptions): Promise<boolean> {
  const { competitorId, organizationId, scanType, urgent = false } = options;

  const scanRunId = await createScanRun(competitorId, organizationId, scanType);
  if (!scanRunId) return false;

  try {
    await withTimeout(
      scanQueues[scanType]().add(
        scanType,
        { scanRunId, competitorId, organizationId },
        // Jobs without a priority run before any that have one.
        { jobId: scanRunId, ...(urgent ? {} : { priority: 10 }) }
      ),
      ENQUEUE_TIMEOUT_MS
    );
    return true;
  } catch (error) {
    logger.error("Couldn't queue scan", { competitorId, scanType, error });
    await prisma.scanRun.updateMany({
      where: { id: scanRunId, status: "PENDING" },
      data: { status: "FAILED", finishedAt: new Date(), errorMessage: "Queue unavailable" },
    });
    return false;
  }
}

/** The advisory lock makes check-then-create safe when the API and the
 *  scheduler reach for the same scan at the same moment. */
function createScanRun(
  competitorId: string,
  organizationId: string,
  jobName: ScanType
): Promise<string | null> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${jobName}:${competitorId}`}))`;
    const active = await tx.scanRun.findFirst({
      where: { competitorId, jobName, status: { in: ["PENDING", "RUNNING"] } },
      select: { id: true },
    });
    if (active) return null;
    const run = await tx.scanRun.create({ data: { competitorId, organizationId, jobName } });
    return run.id;
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  promise.catch(() => undefined); // may still reject after losing the race
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Redis didn't answer within ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
