import { prisma } from "../../shared/database";

export const orgRepository = {
  findById(id: string) {
    return prisma.organization.findUnique({
      where: { id },
      include: { _count: { select: { competitors: true } } },
    });
  },

  updateName(id: string, name: string) {
    return prisma.organization.update({ where: { id }, data: { name } });
  },

  listMembers(organizationId: string) {
    return prisma.user.findMany({
      where: { organizationId },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        fullName: true,
        email: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
      },
    });
  },
};
