import type { CompanySignal, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../change-log/changelog.repository";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { BlogPost, ScanTarget } from "../website/website.types";
import type { ClassifiedNews, CompanyNewsType } from "./company.types";

const withCompetitor = {
  competitor: { select: { name: true } },
} satisfies Prisma.CompanySignalInclude;
export type NewsWithCompetitor = Prisma.CompanySignalGetPayload<{ include: typeof withCompetitor }>;

export type CompanyFilter = {
  organizationId: string;
  competitorId?: string | undefined;
  type?: CompanyNewsType | undefined;
};

export const companyRepository = {
  /** Its name, and what the last website scan saw. */
  async getContext(competitorId: string) {
    const latest = (pageType: string) =>
      prisma.websiteSnapshot.findFirst({
        where: { competitorId, pageType },
        orderBy: { scannedAt: "desc" },
        select: { structure: true },
      });
    const [competitor, homepage, blog] = await Promise.all([
      prisma.competitor.findUniqueOrThrow({
        where: { id: competitorId },
        select: { name: true },
      }),
      latest("homepage"),
      latest("blog"),
    ]);
    return {
      name: competitor.name,
      headline: (homepage?.structure as { headline?: string | null } | null)?.headline ?? null,
      blogPosts: (blog?.structure as { posts?: BlogPost[] } | null)?.posts ?? [],
      hasBlog: blog !== null,
    };
  },

  async listKnownIds(competitorId: string): Promise<Set<string>> {
    const rows = await prisma.companySignal.findMany({
      where: { competitorId },
      select: { externalId: true },
    });
    return new Set(rows.map(({ externalId }) => externalId));
  },

  listRecent(competitorId: string, since: Date): Promise<CompanySignal[]> {
    return prisma.companySignal.findMany({
      where: { competitorId, scannedAt: { gte: since }, type: { not: "press" } },
    });
  },

  add(
    { id: competitorId, organizationId }: ScanTarget,
    news: (ClassifiedNews & { externalId: string })[],
    describe: (added: CompanySignal[]) => RecordSignalInput[]
  ): Promise<{ added: number; signals: Signal[] }> {
    return prisma.$transaction(async (tx) => {
      const added = await tx.companySignal.createManyAndReturn({
        data: news.map(({ url, publishedAt, ...item }) => ({
          ...item,
          competitorId,
          organizationId,
          sourceUrl: url,
          occurredAt: publishedAt,
        })),
        skipDuplicates: true,
      });
      return {
        added: added.length,
        signals: await changelogRepository.recordAll(tx, describe(added)),
      };
    });
  },

  async list(
    { organizationId, competitorId, type }: CompanyFilter,
    page: { limit: number; offset: number }
  ): Promise<{ items: NewsWithCompetitor[]; total: number }> {
    const where: Prisma.CompanySignalWhereInput = {
      organizationId,
      ...(competitorId ? { competitorId } : {}),
      ...(type ? { type } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.companySignal.findMany({
        where,
        orderBy: [{ occurredAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.companySignal.count({ where }),
    ]);
    return { items, total };
  },

  listMoves(organizationId: string, since: Date, competitorId?: string) {
    return prisma.companySignal.findMany({
      where: {
        organizationId,
        ...(competitorId ? { competitorId } : {}),
        type: { in: ["funding", "exec_change"] },
        // Undated ones come from their own pages, as of when they were found
        OR: [{ occurredAt: { gte: since } }, { occurredAt: null, scannedAt: { gte: since } }],
      },
      orderBy: [{ occurredAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
      include: withCompetitor,
    });
  },

  /** Every competitor, also those nobody wrote about. */
  countCoverage(organizationId: string, since: Date) {
    return prisma.competitor.findMany({
      where: { organizationId },
      select: {
        id: true,
        name: true,
        _count: {
          select: { companySignals: { where: { source: "gdelt", occurredAt: { gte: since } } } },
        },
      },
    });
  },
};
