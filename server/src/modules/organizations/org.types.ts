import type { Plan, Role } from "@prisma/client";

export interface OrganizationDTO {
  id: string;
  name: string;
  plan: Plan;
  /** The requesting user's role in this organization. */
  role: Role;
  competitorCount: number;
  competitorLimit: number;
  /** What each plan allows, to compare them. */
  planLimits: Record<Plan, number>;
  createdAt: string;
}

export interface MemberDTO {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: Role;
  joinedAt: string;
}
