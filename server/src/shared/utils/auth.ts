import type { Plan, Role } from "@prisma/client";
import type { Request } from "express";
import { AppError } from "./appError";

export interface TenantContext {
  organizationId: string;
  userId: string;
  role: Role;
  plan: Plan;
}

/** The signed-in user's ID. Throws a 401 if requireAuth didn't run. */
export function getUserId(req: Request): string {
  const userId = req.user?.sub;
  if (!userId) throw new AppError("You need to be signed in to do that.", 401);
  return userId;
}

/** The organization this request acts for. Throws a 401 if requireTenant
 *  didn't run, so a route can't silently query without a tenant. */
export function getTenant(req: Request): TenantContext {
  if (!req.tenant) throw new AppError("You need to be signed in to do that.", 401);
  return req.tenant;
}
