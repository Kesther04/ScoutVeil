import type { Response } from "express";
import { env } from "../../config/env";

const ACCESS_COOKIE = "accessToken";
const REFRESH_COOKIE = "refreshToken";

/** Deployed, the client and API live on different sites, which needs
 *  SameSite=None, and browsers only accept that together with Secure. Local
 *  development over plain http is same-site, so Lax works there. */
const secure =
  env.COOKIE_SECURE || env.NODE_ENV === "production" || env.FRONTEND_URL.startsWith("https://");

const baseOptions = {
  httpOnly: true,
  secure,
  sameSite: secure ? ("none" as const) : ("lax" as const),
  path: "/",
};

export function setAccessCookie(res: Response, token: string) {
  res.cookie(ACCESS_COOKIE, token, {
    ...baseOptions,
    maxAge: env.ACCESS_TOKEN_TTL * 60 * 1000,
  });
}

export function setRefreshCookie(res: Response, token: string, ttlDays: number) {
  res.cookie(REFRESH_COOKIE, token, {
    ...baseOptions,
    maxAge: ttlDays * 24 * 60 * 60 * 1000,
    path: "/auth", // only sent back on auth routes, matches app.use("/auth", authRouter)
  });
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, baseOptions);
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions, path: "/auth" });
}

export const COOKIE_NAMES = { ACCESS_COOKIE, REFRESH_COOKIE };
