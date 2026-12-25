import { COMPETITOR_LIMITS } from "../../shared/constants/planLimits";
import { AppError } from "../../shared/utils/appError";
import type { TenantContext } from "../../shared/utils/auth";
import { orgRepository } from "./org.repository";
import type { MemberDTO, OrganizationDTO } from "./org.types";

export const orgService = {
  async getCurrent(tenant: TenantContext): Promise<OrganizationDTO> {
    const org = await orgRepository.findById(tenant.organizationId);
    if (!org) throw new AppError("Organization not found.", 404);

    return {
      id: org.id,
      name: org.name,
      plan: org.plan,
      role: tenant.role,
      competitorCount: org._count.competitors,
      competitorLimit: COMPETITOR_LIMITS[org.plan],
      planLimits: COMPETITOR_LIMITS,
      createdAt: org.createdAt.toISOString(),
    };
  },

  async rename(tenant: TenantContext, name: string): Promise<OrganizationDTO> {
    await orgRepository.updateName(tenant.organizationId, name);
    return this.getCurrent(tenant);
  },

  async listMembers(tenant: TenantContext): Promise<MemberDTO[]> {
    const members = await orgRepository.listMembers(tenant.organizationId);
    return members.map(({ createdAt, ...member }) => ({
      ...member,
      joinedAt: createdAt.toISOString(),
    }));
  },
};
