import type { Organization } from "../../shared/hooks/useOrganization";

export type Role = Organization["role"];

export type Member = {
  id: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  role: Role;
  joinedAt: string;
};
