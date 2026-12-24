import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { AppError } from "../utils/appError";
import { logger } from "../utils/logger";

export function errorMiddleware(
  // Anything can be thrown, and driver errors have no shared type.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  // 1. Handled App Errors
  if (err instanceof AppError) {
    return res.status(err.status).json({
      message: err.message,
      errors: err.fieldErrors,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  // Malformed or oversized request bodies, rejected by express.json()
  if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
    return res.status(err.status).json({ message: "The request body couldn't be read." });
  }

  // 2. Prisma Database Query Errors (Known codes)
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    logger.error(`[Prisma Query Error ${err.code}]: ${err.message}`);
    const status = err.code === "P2002" ? 409 : err.code === "P2025" ? 404 : 500;
    return res.status(status).json({ message: getPrismaUserFriendlyMessage(err) });
  }

  // 3. Neon WebSocket Connection / Timeout Errors
  const isNeonError =
    err?.constructor?.name === "ErrorEvent" ||
    err?.clientVersion ||
    err instanceof Prisma.PrismaClientInitializationError;

  if (isNeonError) {
    const code = extractErrorCode(err) || "ETIMEDOUT";

    // Log ONLY a clean string. NEVER pass `err` or metadata objects into logger.error!
    logger.error(`[Database Error]: Connection to Neon pooler timed out (${code}).`);

    return res.status(503).json({
      message: "Database connection timed out. Please try again.",
    });
  }

  // 4. General Fallback (Only log string messages, never raw object graphs)
  const cleanMessage = err?.message || (typeof err === "string" ? err : "Unknown system error");
  logger.error(`[Unhandled Error]: ${cleanMessage}`);

  return res.status(500).json({ message: "Something went wrong. Please try again." });
}

/** Safely extracts ETIMEDOUT without triggering object serialization */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractErrorCode(err: any): string | undefined {
  try {
    const kErrorSymbol = Object.getOwnPropertySymbols(err || {}).find(
      (sym) => sym.description === "kError"
    );
    return (kErrorSymbol && err[kErrorSymbol]?.code) || err?.code;
  } catch {
    return undefined;
  }
}

function getPrismaUserFriendlyMessage(err: Prisma.PrismaClientKnownRequestError): string {
  switch (err.code) {
    case "P2002":
      return "That already exists.";
    case "P2025":
      return "The requested record was not found.";
    default:
      return "A database error occurred.";
  }
}
