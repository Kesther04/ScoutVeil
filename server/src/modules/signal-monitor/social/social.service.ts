import { signalConfig } from "../../../config/signals";
import { signalDetected } from "../../../infrastructure/events/signal.events";
import {
  hasBaseline,
  hasReadSource,
  latestSourceStatuses,
} from "../../../infrastructure/jobs/scan-history";
import type { Profiles } from "../../../shared/utils/profiles";
import type { RecordSignalInput } from "../change-log/changelog.types";
import type { ScanTarget } from "../website/website.types";
import { findNarrativeShift, reviewShift } from "./social.narrative";
import { socialRepository, type PostWithCompetitor, type SocialFilter } from "./social.repository";
import { readSocialSources } from "./social.scraper";
import {
  SOCIAL_PLATFORMS,
  type NarrativeShiftDTO,
  type SocialPlatform,
  type SocialPostDTO,
  type SocialSourceStatus,
  type SocialSummaryDTO,
} from "./social.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const REPEAT_MS = 60 * DAY_MS;
const NAMES: Record<SocialPlatform, string> = { linkedin: "LinkedIn", x: "X", bluesky: "Bluesky" };

export type SocialScanResult = {
  /** "read" also when there was no account to read: the homepage and blog
   *  were still looked at. */
  outcome: "read" | "failed";
  added: number;
  sources: Record<string, SocialSourceStatus>;
  xAccount: { url: string; id: string } | null;
  retryable: boolean;
};

export const socialService = {
  async scanCompetitor(target: ScanTarget): Promise<SocialScanResult> {
    const isFirstScan = !(await hasBaseline(target.id, "social-scan"));
    const profiles = await socialRepository.getProfiles(target.id);
    const reads = await readSocialSources(
      profiles,
      await socialRepository.getKnownX(target.id, profiles.x)
    );

    let added = 0;
    let xAccount: SocialScanResult["xAccount"] = null;
    for (const read of reads) {
      if (read.status !== "read") continue;
      const isKnown = await hasReadSource(target.id, "social-scan", read.platform);
      const saved = await socialRepository.save(target, read.platform, read.posts, (posts) =>
        isKnown && posts.length > 0 ? [describePosts(target, read.platform, posts)] : []
      );
      saved.signals.forEach((signal) => signalDetected.emit(signal));
      added += saved.added;
      if (read.accountId && profiles.x) xAccount = { url: profiles.x, id: read.accountId };
    }
    if (!isFirstScan) await reportNarrativeShift(target);

    const failed = reads.filter((read) => read.status === "failed");
    const wasRead = reads.some((read) => read.status === "read");
    return {
      outcome: failed.length > 0 && !wasRead ? "failed" : "read",
      added,
      sources: Object.fromEntries(reads.map(({ platform, status }) => [platform, status])),
      xAccount,
      retryable: failed.some((read) => "retryable" in read && read.retryable === true),
    };
  },

  async listPosts(filter: SocialFilter, page: { limit: number; offset: number }) {
    const { items, total } = await socialRepository.list(filter, page);
    return { items: items.map(toDTO), total };
  },

  async getSummary(organizationId: string, competitorId?: string): Promise<SocialSummaryDTO> {
    const [competitors, shifts, counts] = await Promise.all([
      socialRepository.listCompetitors(organizationId, competitorId),
      socialRepository.listShifts(organizationId, competitorId),
      socialRepository.countPostsSince(organizationId, new Date(Date.now() - 30 * DAY_MS)),
    ]);
    const statuses = await latestSourceStatuses(
      competitors.map(({ id }) => id),
      "social-scan"
    );
    return {
      shifts: shifts.map((signal) => {
        const evidence = signal.evidence as Pick<
          NarrativeShiftDTO,
          "theme" | "before" | "after" | "examples" | "explanation"
        >;
        return {
          id: signal.id,
          competitorId: signal.competitorId,
          competitorName: signal.competitor.name,
          theme: evidence.theme,
          summary: signal.summary,
          explanation: evidence.explanation ?? null,
          before: evidence.before,
          after: evidence.after,
          examples: evidence.examples,
          detectedAt: signal.detectedAt.toISOString(),
        };
      }),
      accounts: competitors.flatMap(({ id, name, profiles }) =>
        SOCIAL_PLATFORMS.map((platform) => ({
          competitorId: id,
          competitorName: name,
          platform,
          ...describeAccount(platform, profiles as Profiles, statuses.get(id)?.[platform]),
          postsThisMonth:
            counts.find((row) => row.competitorId === id && row.platform === platform)?._count ?? 0,
        }))
      ),
    };
  },
};

/** What's true now comes first: a key or an address may have been added since
 *  the last scan. */
function describeAccount(
  platform: SocialPlatform,
  profiles: Profiles,
  last: string | undefined
): { status: SocialSourceStatus | "waiting"; url: string | null } {
  const url = profiles[platform] ?? null;
  if (!url) return { status: "no_profile", url };
  if (platform === "linkedin") return { status: "not_allowed", url };
  if (platform === "x" && !signalConfig.x.enabled) return { status: "needs_key", url };
  const isOutdated = !last || last === "needs_key" || last === "no_profile";
  return { status: isOutdated ? "waiting" : (last as SocialSourceStatus), url };
}

function describePosts(
  target: ScanTarget,
  platform: SocialPlatform,
  posts: { id: string; content: string; url: string }[]
): RecordSignalInput {
  const newest = posts[0]!;
  const text = newest.content.replace(/\s+/g, " ").trim();
  const quote = text.length > 140 ? `${text.slice(0, 139).trimEnd()}…` : text;
  const count = posts.length === 1 ? "New post" : `${posts.length} new posts`;
  return {
    competitorId: target.id,
    organizationId: target.organizationId,
    signalType: "SOCIAL",
    severity: "LOW",
    summary: `${count} on ${NAMES[platform]}: "${quote}"`,
    evidence: {
      event: "posts",
      platform,
      count: posts.length,
      posts: posts.slice(0, 10).map(({ content }) => content.slice(0, 300)),
    },
    sourceUrl: newest.url,
    sourceLabel: NAMES[platform],
    sourceTable: "social_posts",
    sourceRef: newest.id,
  };
}

/** Compares everything they say in public, not only posts: the homepage and
 *  the blog show a change of direction too. */
async function reportNarrativeShift(target: ScanTarget): Promise<void> {
  const shift = findNarrativeShift(await socialRepository.listMessages(target.id));
  if (!shift) return;
  const since = new Date(Date.now() - REPEAT_MS);
  if (await socialRepository.hasShiftSince(target.id, shift.theme, since)) return;
  const review = await reviewShift(shift);
  if (!review) return;

  const percent = (share: number) => Math.round(share * 100);
  const source = shift.examples[0]!;
  const signal = await socialRepository.recordSignal({
    competitorId: target.id,
    organizationId: target.organizationId,
    signalType: "SOCIAL",
    severity: "HIGH",
    summary: `Messaging has shifted towards ${shift.theme}: ${percent(shift.after)}% of what they say in public, up from ${percent(shift.before)}%`,
    evidence: {
      event: "narrative_shift",
      theme: shift.theme,
      before: shift.before,
      after: shift.after,
      explanation: review.explanation,
      examples: shift.examples
        .slice(0, 4)
        .map(({ text, url }) => ({ text: text.slice(0, 280), url })),
    },
    ...(source.url ? { sourceUrl: source.url } : {}),
    sourceTable: "competitors",
    sourceRef: target.id,
    event: `narrative_shift:${shift.theme}:${new Date().toISOString().slice(0, 10)}`,
  });
  signalDetected.emit(signal);
}

function toDTO(post: PostWithCompetitor): SocialPostDTO {
  return {
    id: post.id,
    competitorId: post.competitorId,
    competitorName: post.competitor.name,
    platform: post.platform as SocialPlatform,
    url: post.url,
    content: post.content,
    likes: post.likes,
    reposts: post.reposts,
    postedAt: post.postedAt?.toISOString() ?? null,
  };
}
