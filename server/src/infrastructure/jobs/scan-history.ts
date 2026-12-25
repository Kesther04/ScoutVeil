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

/** Like hasBaseline, for scans that read several sources and report on each
 *  under details.sources. */
export async function hasReadSource(
  competitorId: string,
  jobName: ScanType,
  source: string
): Promise<boolean> {
  const run = await prisma.scanRun.findFirst({
    where: {
      competitorId,
      jobName,
      status: "SUCCESS",
      details: { path: ["sources", source], equals: "read" },
    },
    select: { id: true },
  });
  return run !== null;
}

/** What each competitor's newest successful scan said about its sources. */
export async function latestSourceStatuses(
  competitorIds: string[],
  jobName: ScanType
): Promise<Map<string, Record<string, string>>> {
  const runs = await prisma.scanRun.findMany({
    where: { competitorId: { in: competitorIds }, jobName, status: "SUCCESS" },
    orderBy: { startedAt: "desc" },
    distinct: ["competitorId"],
    select: { competitorId: true, details: true },
  });
  return new Map(
    runs.map(({ competitorId, details }) => [
      competitorId!,
      (details as { sources?: Record<string, string> } | null)?.sources ?? {},
    ])
  );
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
