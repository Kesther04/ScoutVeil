import type { Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";

const withDetails = {
  competitor: { select: { name: true } },
  signal: true,
} satisfies Prisma.RecommendationInclude;
export type RecommendationWithDetails = Prisma.RecommendationGetPayload<{
  include: typeof withDetails;
}>;

type Filter = { organizationId: string; competitorId?: string; actioned?: boolean };

export const recommendationRepository = {
  /** What else happened lately, for context. */
  listEarlier(competitorId: string, since: Date, exceptIds: string[]): Promise<Signal[]> {
    return prisma.signal.findMany({
      where: { competitorId, detectedAt: { gte: since }, id: { notIn: exceptIds } },
      orderBy: { detectedAt: "desc" },
      take: 50,
    });
  },

  async list(
    filter: Filter,
    { limit, offset }: { limit: number; offset: number }
  ): Promise<{ items: RecommendationWithDetails[]; total: number }> {
    const [items, total] = await Promise.all([
      prisma.recommendation.findMany({
        where: filter,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: offset,
        include: withDetails,
      }),
      prisma.recommendation.count({ where: filter }),
    ]);
    return { items, total };
  },

  async setActioned(organizationId: string, id: string, actioned: boolean): Promise<boolean> {
    const { count } = await prisma.recommendation.updateMany({
      where: { id, organizationId },
      data: { actioned },
    });
    return count > 0;
  },
};
