import { prisma } from "../../shared/database";
import type { CreateCompetitorInput, UpdateCompetitorInput } from "./competitor.types";

export const competitorRepository = {
  findAll(userId: string) {
    return prisma.competitor.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
  },

  findById(id: string, userId: string) {
    // Uses findFirst to strictly validate both id AND userId ownership
    return prisma.competitor.findFirst({
      where: { id, userId },
      include: {
        websiteSnapshots: { orderBy: { scannedAt: "desc" }, take: 5 },
        changeLogs: { orderBy: { createdAt: "desc" }, take: 10 },
        threatScores: { orderBy: { computedAt: "desc" }, take: 1 },
      },
    });
  },

  findByDomain(userId: string, domain: string) {
    return prisma.competitor.findFirst({
      where: {
        userId,
        domain: domain.toLowerCase(),
      },
    });
  },

  create(userId: string, data: CreateCompetitorInput) {
    return prisma.competitor.create({
      data: {
        userId,
        name: data.name,
        domain: data.domain.toLowerCase(),
      },
    });
  },

  update(id: string, data: UpdateCompetitorInput) {
    return prisma.competitor.update({
      where: { id },
      data: {
        ...(data.name && { name: data.name }),
        ...(data.domain && { domain: data.domain.toLowerCase() }),
      },
    });
  },

  delete(id: string) {
    return prisma.competitor.delete({
      where: { id },
    });
  },
};