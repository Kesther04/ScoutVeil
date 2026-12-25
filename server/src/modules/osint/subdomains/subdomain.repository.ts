import type { Prisma, Signal, Subdomain } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { searchWords } from "../../../shared/utils/textSearch";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import type { CertifiedHost } from "./subdomain.types";

const withCompetitor = {
  competitor: { select: { name: true, domain: true } },
} satisfies Prisma.SubdomainInclude;

export type SubdomainWithCompetitor = Prisma.SubdomainGetPayload<{
  include: typeof withCompetitor;
}>;

export type SubdomainFilter = {
  organizationId: string;
  competitorId?: string | undefined;
  /** Words to find in the hostname. */
  q?: string | undefined;
  onlyNew?: boolean | undefined;
};

const newSince = (since: Date): Prisma.SubdomainWhereInput => ({
  isBaseline: false,
  firstSeenAt: { gte: since },
});

export const subdomainRepository = {
  listAll(competitorId: string): Promise<Subdomain[]> {
    return prisma.subdomain.findMany({ where: { competitorId } });
  },

  /** Applies one scan. New hosts and their signals are saved together, so a
   *  crash can't leave a host that counts as known but was never reported. */
  applyScan(
    { id: competitorId, organizationId }: ScanTarget,
    scan: { fresh: CertifiedHost[]; renewed: (CertifiedHost & { id: string })[] },
    options: { isBaseline: boolean; now: Date },
    describe: (added: Subdomain[]) => RecordSignalInput[]
  ): Promise<{ added: Subdomain[]; signals: Signal[] }> {
    const { isBaseline, now } = options;
    return prisma.$transaction(
      async (tx) => {
        const added = await tx.subdomain.createManyAndReturn({
          data: scan.fresh.map((host) => ({
            ...host,
            competitorId,
            organizationId,
            isBaseline,
            firstSeenAt: now,
            lastSeenAt: now,
          })),
          skipDuplicates: true,
        });
        for (const { id, firstCertAt, certExpiresAt } of scan.renewed) {
          await tx.subdomain.update({
            where: { id },
            data: { firstCertAt, certExpiresAt, lastSeenAt: now },
          });
        }
        const known = { competitorId };
        await tx.subdomain.updateMany({
          where: { ...known, active: true, certExpiresAt: { lt: now } },
          data: { active: false },
        });
        await tx.subdomain.updateMany({
          where: { ...known, active: false, certExpiresAt: { gte: now } },
          data: { active: true },
        });
        const signals = isBaseline ? [] : await changelogRepository.recordAll(tx, describe(added));
        return { added, signals };
      },
      { timeout: 60_000 }
    );
  },

  async list(
    { organizationId, competitorId, q = "", onlyNew }: SubdomainFilter,
    isNewSince: Date,
    page: { limit: number; offset: number }
  ): Promise<{ items: SubdomainWithCompetitor[]; total: number; newCount: number }> {
    const words = searchWords(q);
    const scope: Prisma.SubdomainWhereInput = {
      organizationId,
      ...(competitorId ? { competitorId } : {}),
      ...(words.length > 0
        ? { AND: words.map((word) => ({ hostname: { contains: word, mode: "insensitive" } })) }
        : {}),
    };
    const where = { ...scope, ...(onlyNew ? newSince(isNewSince) : {}) };
    const [items, total, newCount] = await Promise.all([
      prisma.subdomain.findMany({
        where,
        orderBy: [{ firstSeenAt: "desc" }, { hostname: "asc" }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.subdomain.count({ where }),
      prisma.subdomain.count({ where: { ...scope, ...newSince(isNewSince) } }),
    ]);
    return { items, total, newCount };
  },
};
