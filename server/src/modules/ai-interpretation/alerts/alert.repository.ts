import type { AlertChannel, AlertPreference, Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { SuggestedAction } from "../default-actions";

const withDetails = {
  competitor: { select: { name: true } },
  signal: { include: { recommendation: true } },
} satisfies Prisma.AlertInclude;
export type AlertWithDetails = Prisma.AlertGetPayload<{ include: typeof withDetails }>;

const forEmail = {
  competitor: { select: { name: true } },
  signal: { select: { summary: true, sourceUrl: true } },
  user: { select: { email: true } },
} satisfies Prisma.AlertInclude;
export type UnsentAlert = Prisma.AlertGetPayload<{ include: typeof forEmail }>;

export type NewFinding = {
  signal: Signal;
  action: SuggestedAction;
  recipients: { userId: string; channel: AlertChannel }[];
};

const inAppOf = (userId: string) => ({ userId, channel: "IN_APP" as const });

export const alertRepository = {
  findCompetitor(id: string) {
    return prisma.competitor.findUnique({
      where: { id },
      select: { id: true, name: true, organizationId: true },
    });
  },

  /** Important signals nobody was told about yet. */
  listUnhandled(competitorId: string, since: Date): Promise<Signal[]> {
    return prisma.signal.findMany({
      where: {
        competitorId,
        severity: { in: ["HIGH", "CRITICAL"] },
        // About the time before tracking began
        signalType: { not: "WAYBACK" },
        createdAt: { gte: since },
        recommendation: null,
      },
      orderBy: { detectedAt: "asc" },
    });
  },

  async listPeople(organizationId: string) {
    return prisma.user.findMany({
      where: { organizationId },
      select: { id: true, alertPreference: true },
    });
  },

  /** All or nothing: a finding with a recommendation counts as handled. */
  async saveFindings(findings: NewFinding[]): Promise<void> {
    const ownerOf = ({ signal: { id, competitorId, organizationId } }: NewFinding) => ({
      signalId: id,
      competitorId,
      organizationId,
    });
    await prisma.$transaction([
      prisma.recommendation.createMany({
        data: findings.map((finding) => ({ ...ownerOf(finding), ...finding.action })),
      }),
      prisma.alert.createMany({
        data: findings.flatMap((finding) =>
          finding.recipients.map((recipient) => ({
            ...ownerOf(finding),
            ...recipient,
            title: finding.signal.summary,
            message: `${finding.action.title}. ${finding.action.detail}`,
          }))
        ),
      }),
    ]);
  },

  listUnsentEmails(competitorId: string, since: Date): Promise<UnsentAlert[]> {
    return prisma.alert.findMany({
      where: { competitorId, channel: "EMAIL", sentAt: null, createdAt: { gte: since } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: forEmail,
    });
  },

  async markSent(ids: string[]): Promise<void> {
    await prisma.alert.updateMany({ where: { id: { in: ids } }, data: { sentAt: new Date() } });
  },

  async listInApp(
    userId: string,
    { unreadOnly, limit, offset }: { unreadOnly: boolean; limit: number; offset: number }
  ): Promise<{ items: AlertWithDetails[]; total: number; unread: number }> {
    const where = { ...inAppOf(userId), ...(unreadOnly ? { read: false } : {}) };
    const [items, total, unread] = await Promise.all([
      prisma.alert.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: limit,
        skip: offset,
        include: withDetails,
      }),
      prisma.alert.count({ where }),
      prisma.alert.count({ where: { ...inAppOf(userId), read: false } }),
    ]);
    return { items, total, unread };
  },

  async setRead(userId: string, id: string, read: boolean): Promise<boolean> {
    const { count } = await prisma.alert.updateMany({
      where: { ...inAppOf(userId), id },
      data: { read },
    });
    return count > 0;
  },

  async markAllRead(userId: string): Promise<void> {
    await prisma.alert.updateMany({
      where: { ...inAppOf(userId), read: false },
      data: { read: true },
    });
  },

  findPreference(userId: string): Promise<AlertPreference | null> {
    return prisma.alertPreference.findUnique({ where: { userId } });
  },

  savePreference(
    userId: string,
    changes: Partial<Omit<AlertPreference, "userId" | "updatedAt">>
  ): Promise<AlertPreference> {
    return prisma.alertPreference.upsert({
      where: { userId },
      create: { userId, ...changes },
      update: changes,
    });
  },
};
