import { prisma } from "../../shared/database";
import {
  PENDING_TIMEOUT_MS,
  RUNNING_TIMEOUT_MS,
  SCAN_INTERVALS_MS,
  type ScanType,
} from "../../shared/constants/scanIntervals";
import { logger } from "../../shared/utils/logger";
import { enqueueScan } from "../queues/scan-dispatcher";
import { activeScanTypes } from ".";

const BATCH_SIZE = 500;

/** One scheduler pass. What's due is worked out from the database, not from
 *  per-competitor timers in Redis, so nothing is lost if Redis is wiped or
 *  the server was down when a scan should have run. */
export async function runSchedulerSweep(): Promise<{ closed: number; queued: number }> {
  const closed = await closeStuckRuns();
  let queued = 0;
  for (const scanType of activeScanTypes) queued += await enqueueDueScans(scanType);

  if (closed || queued) logger.info("Scheduler sweep", { closed, queued });
  return { closed, queued };
}

/** Fails runs whose worker or queue entry disappeared. Left alone, they would
 *  block that competitor's scans forever. */
async function closeStuckRuns(now = Date.now()): Promise<number> {
  const close = async (status: "RUNNING" | "PENDING", timeoutMs: number, errorMessage: string) => {
    const { count } = await prisma.scanRun.updateMany({
      where: { status, startedAt: { lt: new Date(now - timeoutMs) } },
      data: { status: "FAILED", finishedAt: new Date(now), errorMessage },
    });
    if (count) logger.warn("Closed stuck scans", { was: status, count });
    return count;
  };
  return (
    (await close("RUNNING", RUNNING_TIMEOUT_MS, "Timed out: the worker stopped responding")) +
    (await close("PENDING", PENDING_TIMEOUT_MS, "Never picked up by a worker"))
  );
}

async function enqueueDueScans(scanType: ScanType): Promise<number> {
  const cutoff = new Date(Date.now() - SCAN_INTERVALS_MS[scanType]);
  const due = await prisma.$queryRaw<{ id: string; organizationId: string }[]>`
    SELECT c."id", c."organizationId"
    FROM "competitors" c
    WHERE c."status" = 'ACTIVE'
      AND NOT EXISTS (
        SELECT 1 FROM "scan_runs" r
        WHERE r."competitorId" = c."id"
          AND r."jobName" = ${scanType}
          AND (r."status" IN ('PENDING', 'RUNNING') OR r."startedAt" > ${cutoff})
          -- A run that failed before any attempt never reached a worker
          AND NOT (r."status" = 'FAILED' AND r."attempts" = 0)
      )
    ORDER BY c."createdAt"
    LIMIT ${BATCH_SIZE}`;

  let queued = 0;
  for (const { id, organizationId } of due) {
    if (await enqueueScan({ competitorId: id, organizationId, scanType })) queued++;
  }
  return queued;
}
