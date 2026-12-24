import type { Plan } from "@prisma/client";

/** How many competitors an organization can track on each plan. */
export const COMPETITOR_LIMITS: Record<Plan, number> = {
  FREE: 3,
  PAID: 10,
};
