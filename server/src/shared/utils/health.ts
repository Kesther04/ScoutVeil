import { setTimeout as sleep } from "timers/promises";
import type { Request, Response } from "express";
import { prisma } from "../database";
import { logger } from "./logger";

const DATABASE_LIMIT_MS = 5_000;

/** For uptime checks. Answers 503 while the database can't be reached. */
export async function healthController(_req: Request, res: Response): Promise<void> {
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      sleep(DATABASE_LIMIT_MS, undefined, { ref: false }).then(() => {
        throw new Error("The database took too long to answer");
      }),
    ]);
    res.json({ status: "ok" });
  } catch (error) {
    // A warning, because this repeats for as long as the trouble lasts
    logger.warn("Health check failed", { error });
    res.status(503).json({ status: "unavailable" });
  }
}
