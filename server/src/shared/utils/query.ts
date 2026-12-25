import type { Request } from "express";
import type { ZodType } from "zod";
import { AppError } from "./appError";

/** Validates a request's query string. An empty parameter counts as absent,
 *  because that's what a cleared filter sends. */
export function parseQuery<T>(schema: ZodType<T>, req: Request): T {
  const given = Object.fromEntries(Object.entries(req.query).filter(([, value]) => value !== ""));
  const result = schema.safeParse(given);
  if (result.success) return result.data;

  const fieldErrors = Object.fromEntries(
    result.error.issues.map((issue) => [issue.path.join(".") || "query", issue.message])
  );
  throw new AppError("Those filters aren't valid.", 422, fieldErrors);
}
