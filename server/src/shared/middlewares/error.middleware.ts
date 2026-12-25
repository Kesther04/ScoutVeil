import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../utils/appError";
import { logger } from "../utils/logger";

/** Answers an address that no route handles. */
export function notFoundMiddleware(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError("There's nothing at this address.", 404));
}

/** Postgres can't store NUL, so a query with one in it could only fail. */
export function rejectNulMiddleware(req: Request, _res: Response, next: NextFunction) {
  next(/%00/.test(req.url) ? new AppError("That address isn't valid.", 400) : undefined);
}

export function errorMiddleware(
  // Anything can be thrown, and driver errors have no shared type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  err: any,
  _req: Request,
  res: Response,
  next: NextFunction
) {
  // Too late to answer with anything else, so Express closes the connection
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    return res.status(err.status).json({
      message: err.message,
      errors: err.fieldErrors,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  // Requests that Express itself turns away: malformed or oversized bodies,
  // or an address with broken encoding
  const requestStatus = err?.status ?? err?.statusCode;
  if (requestStatus >= 400 && requestStatus < 500) {
    return res.status(requestStatus).json({
      message: err.type?.startsWith("entity.")
        ? "The request body couldn't be read."
        : "That request isn't valid.",
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") return res.status(409).json({ message: "That already exists." });
    if (err.code === "P2025") {
      return res.status(404).json({ message: "The requested record was not found." });
    }
  }

  const requestId: string | undefined = res.locals.requestId;
  if (isConnectionError(err)) {
    logger.error("Couldn't reach the database", { code: findCode(err) ?? "unknown" });
    return res
      .status(503)
      .json({ message: "Database connection timed out. Please try again.", requestId });
  }

  // Raw driver errors stay out of the logs. The logger only takes plain
  // fields from an Error, and anything else is reduced to text here.
  const error = err instanceof Error ? err : new Error(String(err?.message ?? err));
  logger.error("Request failed unexpectedly", { error });
  return res.status(500).json({ message: "Something went wrong. Please try again.", requestId });
}

const CONNECTION_CODES = new Set([
  "P1001", // Can't reach the server
  "P1002", // Reached it, but it timed out
  "P1008", // Operation timed out
  "P1017", // The server closed the connection
  "P2024", // No free connection in the pool
  "ECONNREFUSED",
  "ECONNRESET",
  "ENOTFOUND",
  "ETIMEDOUT",
]);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isConnectionError(err: any): boolean {
  return (
    // What Neon's WebSocket driver throws when it can't connect
    err?.constructor?.name === "ErrorEvent" ||
    err instanceof Prisma.PrismaClientInitializationError ||
    CONNECTION_CODES.has(findCode(err) ?? "")
  );
}

/** Neon's ErrorEvent keeps the real error behind a symbol. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function findCode(err: any): string | undefined {
  try {
    const hidden = Object.getOwnPropertySymbols(err ?? {}).find(
      (symbol) => symbol.description === "kError"
    );
    const code = (hidden && err[hidden]?.code) || err?.code || err?.cause?.code;
    return code ? String(code) : undefined;
  } catch {
    return undefined;
  }
}
