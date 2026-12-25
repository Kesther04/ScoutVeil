import type { Prisma, Signal, SslCertificate } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import type { Certificate } from "../subdomains/subdomain.types";

const withCompetitor = {
  competitor: { select: { name: true, domain: true } },
} satisfies Prisma.SslCertificateInclude;

export type CertificateWithCompetitor = Prisma.SslCertificateGetPayload<{
  include: typeof withCompetitor;
}>;

export const sslRepository = {
  listIssuers(competitorId: string): Promise<{ issuer: string | null }[]> {
    return prisma.sslCertificate.findMany({
      where: { competitorId },
      distinct: ["issuer"],
      select: { issuer: true },
    });
  },

  /** Applies one scan. `describe` gets the new rows and every certificate that
   *  names the main domain, and its signals are saved in the same go. */
  applyScan(
    { id: competitorId, organizationId, domain }: ScanTarget,
    certificates: Certificate[],
    options: { isBaseline: boolean; now: Date },
    describe: (added: SslCertificate[], forMainSite: SslCertificate[]) => RecordSignalInput[]
  ): Promise<{ added: SslCertificate[]; signals: Signal[] }> {
    return prisma.$transaction(
      async (tx) => {
        const added = await tx.sslCertificate.createManyAndReturn({
          data: certificates.map(({ names, commonName, ...certificate }) => ({
            ...certificate,
            competitorId,
            organizationId,
            subject: commonName,
            dnsNames: names,
            detectedAt: options.now,
          })),
          skipDuplicates: true,
        });
        if (options.isBaseline) return { added, signals: [] };
        const forMainSite = await tx.sslCertificate.findMany({
          where: { competitorId, dnsNames: { has: domain } },
        });
        const inputs = describe(added, forMainSite);
        return { added, signals: await changelogRepository.recordAll(tx, inputs) };
      },
      { timeout: 60_000 }
    );
  },

  async list(
    filter: { organizationId: string; competitorId?: string | undefined; includeExpired: boolean },
    now: Date,
    page: { limit: number; offset: number }
  ): Promise<{ items: CertificateWithCompetitor[]; total: number }> {
    const where: Prisma.SslCertificateWhereInput = {
      organizationId: filter.organizationId,
      ...(filter.competitorId ? { competitorId: filter.competitorId } : {}),
      ...(filter.includeExpired ? {} : { expiresAt: { gt: now } }),
    };
    const [items, total] = await Promise.all([
      prisma.sslCertificate.findMany({
        where,
        orderBy: [{ issuedAt: "desc" }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.sslCertificate.count({ where }),
    ]);
    return { items, total };
  },
};
