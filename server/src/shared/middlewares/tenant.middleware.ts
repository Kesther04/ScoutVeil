import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { prisma } from "../database";
import { AppError } from "../utils/appError";
import { asyncHandler } from "../utils/asyncHandler";
import { getTenant, getUserId } from "../utils/auth";

/** Resolves which organization the request acts for. Must run after
 *  requireAuth. Read from the database, never from the client or the token,
 *  so a role, plan or membership change applies to the very next request. */
export const requireTenant = asyncHandler(async (req, _res, next) => {
  const userId = getUserId(req);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, organizationId: true, organization: { select: { plan: true } } },
  });
  if (!user) throw new AppError("Account not found. Please sign in again.", 401);

  req.tenant = {
    userId,
    organizationId: user.organizationId,
    role: user.role,
    plan: user.organization.plan,
  };
  next();
});

/** Limits a route to certain roles. Must run after requireTenant. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!roles.includes(getTenant(req).role)) {
      return next(new AppError("You don't have permission to do that.", 403));
    }
    next();
  };
}
