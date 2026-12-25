import type { Prisma, Signal, WhoisRecord } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { toWhere, type OsintFilter, type PageRequest } from "../osint.types";
import type { Registration } from "./whois.types";

const withCompetitor = {
  competitor: { select: { name: true, domain: true } },
} satisfies Prisma.WhoisRecordInclude;

export const whoisRepository = {
  latest(competitorId: string): Promise<WhoisRecord | null> {
    return prisma.whoisRecord.findFirst({
      where: { competitorId },
      orderBy: { recordedAt: "desc" },
    });
  },

  /** Adds a row to the history, or marks the current one as still true. */
  save(
    { id: competitorId, organizationId }: ScanTarget,
    registration: Registration,
    options: { currentId: string | null; now: Date },
    describe: (rowId: string) => RecordSignalInput[]
  ): Promise<Signal[]> {
    const { currentId, now } = options;
    const { registrar, registrantOrg, expiresAt, registeredAt, status } = registration;
    return prisma.$transaction(async (tx) => {
      const row = currentId
        ? await tx.whoisRecord.update({ where: { id: currentId }, data: { checkedAt: now } })
        : await tx.whoisRecord.create({
            data: {
              competitorId,
              organizationId,
              registrar,
              registrantOrg,
              expiresAt,
              rawData: { registeredAt, status },
              recordedAt: now,
              checkedAt: now,
            },
          });
      return changelogRepository.recordAll(tx, describe(row.id));
    });
  },

  async list(filter: OsintFilter, { limit, offset }: PageRequest) {
    const where = toWhere(filter);
    const [items, total] = await Promise.all([
      prisma.whoisRecord.findMany({
        where,
        orderBy: [{ recordedAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: offset,
        include: withCompetitor,
      }),
      prisma.whoisRecord.count({ where }),
    ]);
    return { items, total };
  },
};
