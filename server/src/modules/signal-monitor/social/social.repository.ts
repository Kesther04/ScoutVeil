import type { Prisma, Signal } from "@prisma/client";
import { prisma } from "../../../shared/database";
import type { Profiles } from "../../../shared/utils/profiles";
import { changelogRepository } from "../change-log/changelog.repository";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ChangeItem, ScanTarget } from "../website/website.types";
import { HEADLINE_WEIGHT, type Message } from "./social.narrative";
import type { ScrapedPost, SocialPlatform } from "./social.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const withCompetitor = {
  competitor: { select: { name: true } },
} satisfies Prisma.SocialPostInclude;
export type PostWithCompetitor = Prisma.SocialPostGetPayload<{ include: typeof withCompetitor }>;

export type SocialFilter = {
  organizationId: string;
  competitorId?: string | undefined;
  platform?: SocialPlatform | undefined;
};

export const socialRepository = {
  async getProfiles(competitorId: string): Promise<Profiles> {
    const { profiles } = await prisma.competitor.findUniqueOrThrow({
      where: { id: competitorId },
      select: { profiles: true },
    });
    return profiles as Profiles;
  },

  /** What earlier scans of this X account left behind. */
  async getKnownX(competitorId: string, profile: string | null | undefined) {
    if (!profile) return { lastXPost: null, xAccountId: null };
    const [post, run] = await Promise.all([
      prisma.socialPost.findFirst({
        // Another account may have been followed before
        where: { competitorId, platform: "x", url: { startsWith: `${profile}/` } },
        orderBy: { postedAt: "desc" },
        select: { externalId: true },
      }),
      prisma.scanRun.findFirst({
        where: {
          competitorId,
          jobName: "social-scan",
          status: "SUCCESS",
          details: { path: ["xAccount", "url"], equals: profile },
        },
        orderBy: { startedAt: "desc" },
        select: { details: true },
      }),
    ]);
    const details = run?.details as { xAccount?: { id: string } } | undefined;
    return { lastXPost: post?.externalId ?? null, xAccountId: details?.xAccount?.id ?? null };
  },

  /** Saves the posts that are new, and tells about them in one signal per
   *  platform when they're news. */
  save(
    { id: competitorId, organizationId }: ScanTarget,
    platform: SocialPlatform,
    posts: ScrapedPost[],
    describe: (added: { id: string; content: string; url: string }[]) => RecordSignalInput[]
  ): Promise<{ added: number; signals: Signal[] }> {
    return prisma.$transaction(async (tx) => {
      const added = await tx.socialPost.createManyAndReturn({
        data: posts.map((post) => ({ ...post, platform, competitorId, organizationId })),
        skipDuplicates: true,
      });
      const newestFirst = added.sort(
        (a, b) => (b.postedAt?.getTime() ?? 0) - (a.postedAt?.getTime() ?? 0)
      );
      const signals = await changelogRepository.recordAll(tx, describe(newestFirst));
      return { added: added.length, signals };
    });
  },

  /** Everything a competitor said in public over the last four months. */
  async listMessages(competitorId: string): Promise<Message[]> {
    const since = new Date(Date.now() - 120 * DAY_MS);
    const [posts, changes, firstHeadline] = await Promise.all([
      prisma.socialPost.findMany({ where: { competitorId, postedAt: { gte: since } } }),
      prisma.signal.findMany({
        where: { competitorId, signalType: "WEBSITE", detectedAt: { gte: since } },
        select: { evidence: true, detectedAt: true, sourceUrl: true },
      }),
      prisma.websiteSnapshot.findFirst({
        where: { competitorId, pageType: "homepage" },
        orderBy: { scannedAt: "asc" },
        select: { structure: true, scannedAt: true, url: true },
      }),
    ]);
    const messages: Message[] = posts.map(({ content, url, postedAt }) => ({
      text: content,
      url,
      at: postedAt!,
      weight: 1,
    }));
    const headline = (firstHeadline?.structure as { headline?: string | null } | null)?.headline;
    if (firstHeadline && headline) {
      const { scannedAt: at, url } = firstHeadline;
      messages.push({ text: headline, url, at, weight: HEADLINE_WEIGHT });
    }
    for (const { evidence, detectedAt: at, sourceUrl } of changes) {
      for (const change of (evidence as { changes?: ChangeItem[] } | null)?.changes ?? []) {
        if (change.kind === "post_published") {
          messages.push({ text: change.title, url: change.url, at, weight: 1 });
        } else if (change.kind === "headline_rewritten") {
          messages.push({ text: change.to, url: sourceUrl, at, weight: HEADLINE_WEIGHT });
        }
      }
    }
    return messages;
  },

  async hasShiftSince(competitorId: string, theme: string, since: Date): Promise<boolean> {
    const signal = await prisma.signal.findFirst({
      where: {
        competitorId,
        signalType: "SOCIAL",
        detectedAt: { gte: since },
        AND: [
          { evidence: { path: ["event"], equals: "narrative_shift" } },
          { evidence: { path: ["theme"], equals: theme } },
        ],
      },
      select: { id: true },
    });
    return signal !== null;
  },

  recordSignal(input: RecordSignalInput): Promise<Signal> {
    return prisma.$transaction((tx) => changelogRepository.record(tx, input));
  },

  async list(
    filter: SocialFilter,
    page: { limit: number; offset: number }
  ): Promise<{ items: PostWithCompetitor[]; total: number }> {
    const { organizationId, competitorId, platform } = filter;
    const where: Prisma.SocialPostWhereInput = {
      organizationId,
      ...(competitorId ? { competitorId } : {}),
      ...(platform ? { platform } : {}),
    };
    const [items, total] = await Promise.all([
      prisma.socialPost.findMany({
        where,
        orderBy: [{ postedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: page.limit,
        skip: page.offset,
        include: withCompetitor,
      }),
      prisma.socialPost.count({ where }),
    ]);
    return { items, total };
  },

  listShifts(organizationId: string, competitorId?: string) {
    return prisma.signal.findMany({
      where: {
        organizationId,
        ...(competitorId ? { competitorId } : {}),
        signalType: "SOCIAL",
        detectedAt: { gte: new Date(Date.now() - 90 * DAY_MS) },
        evidence: { path: ["event"], equals: "narrative_shift" },
      },
      orderBy: { detectedAt: "desc" },
      include: withCompetitor,
    });
  },

  listCompetitors(organizationId: string, competitorId?: string) {
    return prisma.competitor.findMany({
      where: { organizationId, ...(competitorId ? { id: competitorId } : {}) },
      orderBy: { name: "asc" },
      select: { id: true, name: true, profiles: true },
    });
  },

  countPostsSince(organizationId: string, since: Date) {
    return prisma.socialPost.groupBy({
      by: ["competitorId", "platform"],
      where: { organizationId, postedAt: { gte: since } },
      _count: true,
    });
  },
};
