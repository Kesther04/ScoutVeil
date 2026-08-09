// src/shared/utils/auth.ts
import type { Request } from "express";
import { AppError } from "./appError";

/**
 * Safely extracts and returns the authenticated user's ID from the Express request.
 * Throws a 401 AppError if req.user is undefined or missing a sub property.
 */
export function getUserId(req: Request): string {
  const userId = req.user?.sub;

  if (!userId) {
    throw new AppError("You need to be signed in to do that.", 401);
  }

  return userId;
}