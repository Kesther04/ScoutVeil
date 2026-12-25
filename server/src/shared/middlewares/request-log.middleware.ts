import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";
import { runWithLogContext } from "../utils/log-context";
import { logger } from "../utils/logger";

const SLOW_MS = 3_000;

/** Gives each request an ID, which every log line about it carries, and logs
 *  how it ended. The ID is sent back, so a problem someone reports can be
 *  found in the logs. */
export function requestLogMiddleware(req: Request, res: Response, next: NextFunction) {
  const requestId = randomUUID();
  const startedAt = performance.now();
  // Query strings are left out: they can hold search terms and tokens.
  const path = req.originalUrl.split("?")[0];
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  res.on("finish", () => {
    const durationMs = Math.round(performance.now() - startedAt);
    const isSlow = durationMs >= SLOW_MS;
    const level =
      res.statusCode >= 500 || isSlow
        ? "warn" // The error itself is logged by the error middleware
        : res.statusCode < 400 && ["GET", "OPTIONS"].includes(req.method)
          ? "debug"
          : "info";
    logger[level](isSlow ? "Slow request" : "Request", {
      requestId,
      method: req.method,
      path,
      status: res.statusCode,
      durationMs,
      organizationId: req.tenant?.organizationId,
    });
  });

  runWithLogContext({ requestId }, next);
}
