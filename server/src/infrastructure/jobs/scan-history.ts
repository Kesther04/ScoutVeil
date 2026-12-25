import type { Prisma } from "@prisma/client";
import { prisma } from "../../shared/database";
import type { ScanType } from "../../shared/constants/scanIntervals";

/** What a scan reports about itself, stored in ScanRun.details. Outcome is
 *  "read" when its source was really read, even if nothing was in it. */
export type ScanReport = { outcome: string; [key: string]: Prisma.InputJsonValue | null };

/** Whether an earlier scan already read its source. The first one that does is
 *  the baseline: everything it finds was there before tracking began, so none
 *  of it is news. */
export async function hasBaseline(
  competitorId: string,
  jobName: ScanType,
  source?: string
): Promise<boolean> {
  const matches = (key: string, equals: string): Prisma.ScanRunWhereInput => ({
    details: { path: [key], equals },
  });
  const run = await prisma.scanRun.findFirst({
    where: {
      competitorId,
      jobName,
      status: "SUCCESS",
      AND: [matches("outcome", "read"), ...(source ? [matches("source", source)] : [])],
    },
    select: { id: true },
  });
  return run !== null;
}

/** The details of the newest successful scan that read this source. */
export async function lastReport(
  competitorId: string,
  jobName: ScanType,
  source: string
): Promise<ScanReport | null> {
  const run = await prisma.scanRun.findFirst({
    where: {
      competitorId,
      jobName,
      status: "SUCCESS",
      details: { path: ["source"], equals: source },
    },
    orderBy: { startedAt: "desc" },
    select: { details: true },
  });
  return (run?.details as ScanReport | undefined) ?? null;
}

/** When a scan last read this source, so paid ones can be asked less often. */
export async function lastReadAt(
  competitorId: string,
  jobName: ScanType,
  source: string
): Promise<Date | null> {
  const run = await prisma.scanRun.findFirst({
    where: {
      competitorId,
      jobName,
      status: "SUCCESS",
      AND: [
        { details: { path: ["outcome"], equals: "read" } },
        { details: { path: ["source"], equals: source } },
      ],
    },
    orderBy: { startedAt: "desc" },
    select: { startedAt: true },
  });
  return run?.startedAt ?? null;
}
