import rateLimit from "express-rate-limit";
import { env } from "../../config/env";

function createLimiter(windowMs: number, limit: number, message: string) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message },
    skip: () => env.NODE_ENV === "test",
  });
}

const MINUTE = 60 * 1000;

/** Tight limiter for login/register/forgot-password to blunt credential stuffing & abuse. */
export const authRateLimiter = createLimiter(
  15 * MINUTE,
  10,
  "Too many attempts. Please try again later."
);

/** Looser limiter for /auth/me, /auth/refresh and /auth/logout, which fire on every page load. */
export const sessionRateLimiter = createLimiter(MINUTE, 60, "Too many requests. Please slow down.");

/** General limiter for signed-in API routes. */
export const apiRateLimiter = createLimiter(MINUTE, 120, "Too many requests. Please slow down.");

/** Adding a competitor starts a real browser scan, so adding and removing in
 *  a loop has to be capped separately from the plan limit. */
export const competitorCreateRateLimiter = createLimiter(
  15 * MINUTE,
  30,
  "You're adding competitors too quickly. Please try again in a few minutes."
);
