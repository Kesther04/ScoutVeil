/** Shows what every queue is doing, and which scans are stuck or failing.
 *    npm run queues:status */
import { env } from "../config/env";
import { activeScanTypes } from "../infrastructure/jobs";
import { scanQueues } from "../infrastructure/queues";
import { closeQueues } from "../infrastructure/queues/connection";
import { RUNNING_TIMEOUT_MS } from "../shared/constants/scanIntervals";
import { prisma } from "../shared/database";

const HOUR_MS = 60 * 60 * 1000;

async function main() {
  console.log(`Redis: ${new URL(env.REDIS_URL).host}\n`);

  const queues = new Set(activeScanTypes.map((scanType) => scanQueues[scanType]()));
  const rows: Record<string, Record<string, number>> = {};
  for (const queue of queues) {
    rows[queue.name] = await queue.getJobCounts(
      "active",
      "waiting",
      "prioritized",
      "delayed",
      "failed"
    );
  }
  console.table(rows);

  const stuck = await prisma.scanRun.findMany({
    where: {
      OR: [
        { status: "RUNNING", startedAt: { lt: new Date(Date.now() - RUNNING_TIMEOUT_MS) } },
        { status: "PENDING", startedAt: { lt: new Date(Date.now() - HOUR_MS) } },
      ],
    },
    orderBy: { startedAt: "asc" },
    take: 20,
  });
  const failed = await prisma.scanRun.findMany({
    where: { status: "FAILED", finishedAt: { gt: new Date(Date.now() - 24 * HOUR_MS) } },
    orderBy: { finishedAt: "desc" },
    take: 20,
  });

  const competitors = await prisma.competitor.findMany({
    where: { id: { in: [...stuck, ...failed].flatMap((run) => run.competitorId ?? []) } },
    select: { id: true, domain: true },
  });
  const domains = new Map(competitors.map(({ id, domain }) => [id, domain]));

  const print = (title: string, runs: typeof stuck) => {
    console.log(`\n${title}: ${runs.length || "none"}`);
    for (const run of runs) {
      const domain = domains.get(run.competitorId ?? "") ?? "(removed)";
      console.log(
        `  ${run.startedAt.toISOString()}  ${run.jobName}  ${domain}  ${run.status}` +
          `  attempts=${run.attempts}  ${run.errorMessage ?? ""}`
      );
    }
  };
  print("Stuck scans", stuck);
  print("Failed in the last 24 hours", failed);
}

const giveUp = setTimeout(() => {
  console.error("Redis isn't answering. Is it running?");
  process.exit(1);
}, 10_000);

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    clearTimeout(giveUp);
    await Promise.all([closeQueues(), prisma.$disconnect()]);
  });
