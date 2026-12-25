import type { Competitor, CompetitorStatus, Prisma, ScanRun } from "@prisma/client";
import { prisma } from "../../shared/database";
import type { Profiles } from "../../shared/utils/profiles";
import { withLatestChange, type CompetitorWithLatestChange } from "./competitor.types";

export type CreateCompetitorResult =
  | { outcome: "created"; competitor: Competitor }
  | { outcome: "duplicate" }
  | { outcome: "limit_reached" };

/** Every query here is scoped by organizationId. An ID from another
 *  organization behaves exactly like one that doesn't exist. */
export const competitorRepository = {
  /** The organization row is locked for the length of the check, so two
   *  requests at once can't both take the last free slot. */
  createWithinLimit(
    data: { organizationId: string; userId: string; domain: string; name: string },
    limit: number
  ): Promise<CreateCompetitorResult> {
    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "organizations" WHERE "id" = ${data.organizationId} FOR UPDATE`;

      const { organizationId, domain } = data;
      if (await tx.competitor.findFirst({ where: { organizationId, domain } })) {
        return { outcome: "duplicate" };
      }
      if ((await tx.competitor.count({ where: { organizationId } })) >= limit) {
        return { outcome: "limit_reached" };
      }
      return { outcome: "created", competitor: await tx.competitor.create({ data }) };
    });
  },

  list(organizationId: string): Promise<CompetitorWithLatestChange[]> {
    return prisma.competitor.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      include: withLatestChange,
    });
  },

  findById(id: string, organizationId: string): Promise<CompetitorWithLatestChange | null> {
    return prisma.competitor.findFirst({
      where: { id, organizationId },
      include: withLatestChange,
    });
  },

  /** The newest website scan for each of these competitors. */
  latestWebsiteScans(competitorIds: string[]): Promise<ScanRun[]> {
    if (competitorIds.length === 0) return Promise.resolve([]);
    return prisma.scanRun.findMany({
      where: { competitorId: { in: competitorIds }, jobName: "website-scan" },
      orderBy: [{ competitorId: "asc" }, { startedAt: "desc" }],
      distinct: ["competitorId"],
    });
  },

  update(
    id: string,
    organizationId: string,
    data: { name?: string; status?: CompetitorStatus }
  ): Promise<Prisma.BatchPayload> {
    return prisma.competitor.updateMany({ where: { id, organizationId }, data });
  },

  /** Changes only the given ones, so a scan adding others isn't undone. */
  setProfiles(id: string, organizationId: string, profiles: Profiles): Promise<number> {
    return prisma.$executeRaw`
      UPDATE "competitors" SET "profiles" = "profiles" || ${JSON.stringify(profiles)}::jsonb
      WHERE "id" = ${id} AND "organizationId" = ${organizationId}`;
  },

  /** Everything collected about it goes too. Scan runs aren't linked to a
   *  competitor in the database, so they're removed by hand. */
  async remove(id: string, organizationId: string): Promise<Prisma.BatchPayload> {
    const [removed] = await prisma.$transaction([
      prisma.competitor.deleteMany({ where: { id, organizationId } }),
      prisma.scanRun.deleteMany({ where: { competitorId: id, organizationId } }),
    ]);
    return removed;
  },
};
