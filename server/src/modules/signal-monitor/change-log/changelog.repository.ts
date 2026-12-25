import type { Prisma, Signal } from "@prisma/client";
import { prisma, type DbClient } from "../../../shared/database";
import { searchWords } from "../../../shared/utils/textSearch";
import type { HistoryFilter, RecordSignalInput } from "./changelog.types";

const withCompetitor = { competitor: { select: { name: true } } } satisfies Prisma.SignalInclude;
export type SignalWithCompetitor = Prisma.SignalGetPayload<{ include: typeof withCompetitor }>;

export const changelogRepository = {
  /** Writes one detection to the unified evidence log. Takes the caller's
   *  transaction, so a signal and the detail it points to are saved together
   *  or not at all. Recording the same event of a row twice is a no-op. */
  record(db: DbClient, { event, sourceLabel, ...input }: RecordSignalInput): Promise<Signal> {
    const dedupeKey = [input.sourceTable, input.sourceRef, event].filter(Boolean).join(":");
    return db.signal.upsert({
      where: { competitorId_dedupeKey: { competitorId: input.competitorId, dedupeKey } },
      create: {
        ...input,
        ...(sourceLabel ? { evidence: { ...input.evidence, source: sourceLabel } } : {}),
        dedupeKey,
      },
      update: {},
    });
  },

  async recordAll(db: DbClient, inputs: RecordSignalInput[]): Promise<Signal[]> {
    const signals: Signal[] = [];
    for (const input of inputs) signals.push(await this.record(db, input));
    return signals;
  },

  /** Newest first. The ID settles ties, so pages never repeat or skip one. */
  async list(
    filter: HistoryFilter,
    page: { limit: number; offset: number }
  ): Promise<{ signals: SignalWithCompetitor[]; total: number }> {
    const where = toWhere(filter);
    const [signals, total] = await Promise.all([
      prisma.signal.findMany({
        where,
        orderBy: [{ detectedAt: "desc" }, { id: "desc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.signal.count({ where }),
    ]);
    return { signals, total };
  },

  countSince(organizationId: string, since: Date): Promise<number> {
    return prisma.signal.count({ where: toWhere({ organizationId, from: since }) });
  },
};

function toWhere(filter: HistoryFilter): Prisma.SignalWhereInput {
  const { organizationId, competitorId, signalType, q = "", from, to } = filter;
  const words = searchWords(q);
  return {
    organizationId,
    ...(competitorId ? { competitorId } : {}),
    ...(signalType ? { signalType } : {}),
    ...(words.length > 0
      ? {
          AND: words.map((word) => {
            const contains = { contains: word, mode: "insensitive" } as const;
            return { OR: [{ summary: contains }, { competitor: { name: contains } }] };
          }),
        }
      : {}),
    ...(from || to
      ? { detectedAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } }
      : {}),
  };
}
