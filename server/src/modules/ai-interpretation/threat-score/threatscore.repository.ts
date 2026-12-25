import type { Prisma, Signal, ThreatScore } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { ComputedScore } from "./threatscore.types";

const withCompetitor = {
  competitor: { select: { name: true } },
} satisfies Prisma.ThreatScoreInclude;
export type ScoreWithCompetitor = Prisma.ThreatScoreGetPayload<{ include: typeof withCompetitor }>;

export const threatScoreRepository = {
  findCompetitor(competitorId: string) {
    return prisma.competitor.findUnique({
      where: { id: competitorId },
      select: { id: true, organizationId: true, createdAt: true },
    });
  },

  listSignals(competitorId: string, since: Date): Promise<Signal[]> {
    return prisma.signal.findMany({ where: { competitorId, detectedAt: { gte: since } } });
  },

  latestOf(competitorId: string): Promise<ThreatScore | null> {
    return prisma.threatScore.findFirst({
      where: { competitorId },
      orderBy: { computedAt: "desc" },
    });
  },

  save(
    owner: { competitorId: string; organizationId: string },
    score: ComputedScore,
    computedAt: Date
  ): Promise<ThreatScore> {
    return prisma.threatScore.create({
      data: { ...owner, ...score, computedAt },
    });
  },

  /** The newest score of each competitor, highest first. */
  async listLatest(organizationId: string, competitorId?: string): Promise<ScoreWithCompetitor[]> {
    const scores = await prisma.threatScore.findMany({
      where: { organizationId, ...(competitorId ? { competitorId } : {}) },
      orderBy: { computedAt: "desc" },
      distinct: ["competitorId"],
      include: withCompetitor,
    });
    return scores.sort((a, b) => b.score - a.score);
  },

  listHistory(competitorIds: string[], since: Date) {
    return prisma.threatScore.findMany({
      where: { competitorId: { in: competitorIds }, computedAt: { gte: since } },
      orderBy: { computedAt: "asc" },
      select: { competitorId: true, score: true, computedAt: true },
    });
  },

  async listActiveCompetitorIds(): Promise<string[]> {
    const rows = await prisma.competitor.findMany({
      where: { status: "ACTIVE" },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  },
};
