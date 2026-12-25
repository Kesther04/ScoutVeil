import type { DnsRecord, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import { changelogRepository } from "../../signal-monitor/change-log/changelog.repository";
import type { RecordSignalInput } from "../../signal-monitor/change-log/changelog.types";
import type { ScanTarget } from "../../signal-monitor/website/website.types";
import { toWhere, type OsintFilter, type PageRequest } from "../osint.types";
import type { RecordChange, RecordType } from "./dns.types";

const withCompetitor = {
  competitor: { select: { name: true, domain: true } },
} satisfies Prisma.DnsRecordInclude;

export const dnsRepository = {
  listAll(competitorId: string): Promise<DnsRecord[]> {
    return prisma.dnsRecord.findMany({ where: { competitorId } });
  },

  /** The record types some earlier scan could read. */
  async listTypesRead(competitorId: string): Promise<Set<RecordType>> {
    const runs = await prisma.$queryRaw<{ type: RecordType }[]>`
      SELECT DISTINCT jsonb_array_elements_text("details"->'types') AS "type"
      FROM "scan_runs"
      WHERE "competitorId" = ${competitorId}
        AND "jobName" = 'dns-scan'
        AND "status" = 'SUCCESS'
        AND jsonb_typeof("details"->'types') = 'array'`;
    return new Set(runs.map(({ type }) => type));
  },

  /** Saves one type's change along with its signals. `describe` gets the row
   *  that the signals should point at. */
  applyChange(
    { id: competitorId, organizationId }: ScanTarget,
    { type, added, removed }: RecordChange,
    now: Date,
    describe: (rowId: string) => RecordSignalInput[]
  ): Promise<Signal[]> {
    return prisma.$transaction(async (tx) => {
      const isRemoved = { competitorId, recordType: type, value: { in: removed }, removedAt: null };
      const gone = await tx.dnsRecord.findFirst({ where: isRemoved, select: { id: true } });
      await tx.dnsRecord.updateMany({ where: isRemoved, data: { removedAt: now } });
      const rows = await tx.dnsRecord.createManyAndReturn({
        data: added.map((value) => ({
          competitorId,
          organizationId,
          recordType: type,
          value,
          changedAt: now,
        })),
      });
      const rowId = rows[0]?.id ?? gone?.id;
      return rowId ? changelogRepository.recordAll(tx, describe(rowId)) : [];
    });
  },

  async list(filter: OsintFilter, { limit, offset }: PageRequest) {
    const where = toWhere(filter);
    const [items, total] = await Promise.all([
      prisma.dnsRecord.findMany({
        where,
        // What's in place now, then what's gone
        orderBy: [
          { removedAt: { sort: "desc", nulls: "first" } },
          { recordType: "asc" },
          { value: "asc" },
          { id: "asc" },
        ],
        take: limit,
        skip: offset,
        include: withCompetitor,
      }),
      prisma.dnsRecord.count({ where }),
    ]);
    return { items, total };
  },
};
