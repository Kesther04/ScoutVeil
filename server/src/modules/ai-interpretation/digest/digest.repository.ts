import type { Digest, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";

const withCompetitor = { competitor: { select: { name: true } } } satisfies Prisma.DigestInclude;
export type DigestWithCompetitor = Prisma.DigestGetPayload<{ include: typeof withCompetitor }>;

export const digestRepository = {
  listActiveCompetitors(organizationId: string) {
    return prisma.competitor.findMany({
      where: { organizationId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
      select: { id: true, organizationId: true, name: true, createdAt: true },
    });
  },

  async listOrganizationsToBrief(): Promise<string[]> {
    const rows = await prisma.organization.findMany({
      where: { competitors: { some: { status: "ACTIVE" } } },
      select: { id: true },
    });
    return rows.map(({ id }) => id);
  },

  listSignals(competitorId: string, from: Date, to: Date): Promise<Signal[]> {
    return prisma.signal.findMany({
      where: { competitorId, detectedAt: { gte: from, lt: to } },
      orderBy: { detectedAt: "asc" },
    });
  },

  find(competitorId: string, periodEnd: Date): Promise<Digest | null> {
    return prisma.digest.findUnique({
      where: { competitorId_periodEnd: { competitorId, periodEnd } },
    });
  },

  findPrevious(competitorId: string, before: Date): Promise<Digest | null> {
    return prisma.digest.findFirst({
      where: { competitorId, periodEnd: { lt: before } },
      orderBy: { periodEnd: "desc" },
    });
  },

  /** A retried job may get here twice. The first digest stays. */
  save(data: Prisma.DigestUncheckedCreateInput): Promise<Digest> {
    const { competitorId, periodEnd } = data;
    return prisma.digest.upsert({
      where: { competitorId_periodEnd: { competitorId, periodEnd } },
      create: data,
      update: {},
    });
  },

  listIssue(organizationId: string, periodEnd: Date): Promise<DigestWithCompetitor[]> {
    return prisma.digest.findMany({
      where: { organizationId, periodEnd },
      orderBy: [{ score: "desc" }, { competitorId: "asc" }],
      include: withCompetitor,
    });
  },

  /** The newest issue end matching `periodEnd`. */
  async findIssueEnd(
    organizationId: string,
    periodEnd: Prisma.DateTimeFilter | undefined,
    order: "asc" | "desc"
  ): Promise<Date | null> {
    const digest = await prisma.digest.findFirst({
      where: { organizationId, ...(periodEnd ? { periodEnd } : {}) },
      orderBy: { periodEnd: order },
      select: { periodEnd: true },
    });
    return digest?.periodEnd ?? null;
  },

  /** Everyone who didn't turn the weekly email off. */
  listReaders(organizationId: string) {
    return prisma.user.findMany({
      where: {
        organizationId,
        OR: [{ alertPreference: null }, { alertPreference: { weeklyDigest: true } }],
      },
      select: { id: true, email: true },
    });
  },

  async markEmailed(ids: string[]): Promise<void> {
    await prisma.digest.updateMany({ where: { id: { in: ids } }, data: { emailedAt: new Date() } });
  },
};
