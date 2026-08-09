// import cron from "node-cron";
// import { prisma } from "../../shared/database";
// import { websiteService } from "../../modules/signal-monitor/website/website.service";
// import { logger } from "../../shared/utils/logger";

// export function initWebsiteScanJob() {
//   // Runs every day at midnight (00:00)
//   cron.schedule("0 0 * * *", async () => {
//     logger.info("Starting scheduled daily website scraping job...");

//     try {
//       const competitors = await prisma.competitor.findMany();

//       for (const comp of competitors) {
//         const pagesToScan = [
//           { pageType: "homepage", url: `https://${comp.domain}` },
//           { pageType: "pricing", url: `https://${comp.domain}/pricing` },
//         ];

//         for (const page of pagesToScan) {
//           try {
//             await websiteService.scanAndDiffPage({
//               competitorId: comp.id,
//               url: page.url,
//               pageType: page.pageType,
//             });
//             logger.info(`Successfully scanned ${page.pageType} for ${comp.domain}`);
//           } catch (err: any) {
//             logger.error(`Failed to scan ${page.pageType} for ${comp.domain}: ${err.message}`);
//           }
//         }
//       }
//     } catch (error: any) {
//       logger.error(`Error in website scan cron job: ${error.message}`);
//     }
//   });
// }


// src/infrastructure/jobs/website-scan.job.ts
import { prisma } from "../../shared/database";
import { websiteService } from "../../modules/signal-monitor/website/website.service";
import { logger } from "../../shared/utils/logger";

/** Runs the daily website scan across every tracked competitor. Plain
 *  sequential loop, no queue — v1 volume doesn't need BullMQ/Redis, and
 *  a simple loop is easier to reason about when something fails. Each
 *  competitor's scan is wrapped independently so one bad domain doesn't
 *  abort the run for everyone else. Progress is recorded in ScanRun so
 *  failures are visible without digging through logs. */
export async function runWebsiteScanJob(): Promise<void> {
  const competitors = await prisma.competitor.findMany({
    select: { id: true, domain: true },
  });

  logger.info(`Website scan starting for ${competitors.length} competitors`);

  for (const competitor of competitors) {
    const scanRun = await prisma.scanRun.create({
      data: {
        competitorId: competitor.id,
        jobName: "website-scan",
        status: "RUNNING",
      },
    });

    try {
      const results = await websiteService.scanCompetitor(competitor);
      await prisma.scanRun.update({
        where: { id: scanRun.id },
        data: { status: "SUCCESS", finishedAt: new Date() },
      });
      logger.info("Website scan complete", {
        competitorId: competitor.id,
        results,
      });
    } catch (error) {
      await prisma.scanRun.update({
        where: { id: scanRun.id },
        data: {
          status: "FAILED",
          finishedAt: new Date(),
          errorMessage: error instanceof Error ? error.message : String(error),
        },
      });
      logger.error("Website scan failed for competitor", {
        competitorId: competitor.id,
        error,
      });
    }
  }

  logger.info("Website scan run finished");
}
