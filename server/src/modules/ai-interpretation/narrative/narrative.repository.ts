import type { Narrative, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { Story } from "./narrative.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const withCompetitor = { competitor: { select: { name: true } } } satisfies Prisma.NarrativeInclude;
export type NarrativeWithCompetitor = Prisma.NarrativeGetPayload<{
  include: typeof withCompetitor;
}>;

const toRow = ({ title, description, signals }: Story) => ({
  title,
  description,
  linkedSignalIds: signals.map(({ id }) => id),
});

export const narrativeRepository = {
  listSignals(competitorId: string, from: Date, to: Date): Promise<Signal[]> {
    return prisma.signal.findMany({
      where: { competitorId, detectedAt: { gte: from, lt: to } },
      orderBy: { detectedAt: "asc" },
    });
  },

  listRecent(competitorId: string, until: Date): Promise<Narrative[]> {
    return prisma.narrative.findMany({
      where: { competitorId, updatedAt: { gte: new Date(until.getTime() - 60 * DAY_MS) } },
      orderBy: { updatedAt: "desc" },
    });
  },

  async create(
    { competitorId, organizationId }: { competitorId: string; organizationId: string },
    story: Story,
    at: Date
  ): Promise<void> {
    await prisma.narrative.create({
      data: { competitorId, organizationId, ...toRow(story), createdAt: at, updatedAt: at },
    });
  },

  async update(id: string, story: Story, at: Date): Promise<void> {
    await prisma.narrative.updateMany({ where: { id }, data: { ...toRow(story), updatedAt: at } });
  },

  list(
    organizationId: string,
    since: Date,
    competitorId?: string
  ): Promise<NarrativeWithCompetitor[]> {
    return prisma.narrative.findMany({
      where: {
        organizationId,
        ...(competitorId ? { competitorId } : {}),
        updatedAt: { gte: since },
      },
      orderBy: { updatedAt: "desc" },
      include: withCompetitor,
    });
  },

  findSignals(organizationId: string, ids: string[]): Promise<Signal[]> {
    return prisma.signal.findMany({
      where: { organizationId, id: { in: ids } },
      orderBy: { detectedAt: "desc" },
    });
  },
};
