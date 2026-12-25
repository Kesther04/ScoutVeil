import { signalConfig } from "../../../config/signals";
import { SourceError } from "../../../infrastructure/http/public-source";
import { signalSources } from "../../../infrastructure/http/signal-sources";
import type { Profiles } from "../../../shared/utils/profiles";
import type { ScrapedPost, SocialPlatform, SocialRead } from "./social.types";

const FIRST_READ = 30;

type Known = {
  /** ID of the newest stored post on X, so only later ones are paid for. */
  lastXPost: string | null;
  xAccountId: string | null;
};

/** Reads a competitor's own public posts. Replies and reposts are left out:
 *  what a company says to everyone is what shows its direction. */
export async function readSocialSources(profiles: Profiles, known: Known): Promise<SocialRead[]> {
  return [
    { platform: "linkedin", status: profiles.linkedin ? "not_allowed" : "no_profile" },
    await attempt("x", profiles.x, (name) => readX(name, known)),
    await attempt("bluesky", profiles.bluesky, readBluesky),
  ];
}

async function attempt(
  platform: SocialPlatform,
  profile: string | null | undefined,
  read: (name: string) => Promise<SocialRead>
): Promise<SocialRead> {
  if (!profile) return { platform, status: "no_profile" };
  if (platform === "x" && !signalConfig.x.enabled) return { platform, status: "needs_key" };
  try {
    return await read(profile.split("/").pop()!);
  } catch (error) {
    if (!(error instanceof SourceError)) throw error;
    if (error.reason === "not_found") return { platform, status: "no_profile" };
    return { platform, status: "failed", detail: error.message, retryable: error.retryable };
  }
}

type BlueskyFeed = {
  feed?: {
    /** Set on reposts and pinned posts. */
    reason?: { $type?: string };
    post: {
      uri: string;
      author: { handle: string };
      record: { text?: string; createdAt?: string };
      likeCount?: number;
      repostCount?: number;
    };
  }[];
};

/** https://docs.bsky.app/docs/api/app-bsky-feed-get-author-feed */
async function readBluesky(actor: string): Promise<SocialRead> {
  const { feed = [] } = await signalSources.bluesky.getJson<BlueskyFeed>(
    "/xrpc/app.bsky.feed.getAuthorFeed",
    { actor, limit: String(FIRST_READ), filter: "posts_no_replies" }
  );
  const posts = feed
    .filter(({ reason }) => !reason?.$type?.includes("reasonRepost"))
    .flatMap(({ post }): ScrapedPost[] => {
      const id = post.uri.split("/").pop();
      const content = post.record.text?.trim();
      if (!id || !content) return [];
      return [
        {
          externalId: id,
          url: `https://bsky.app/profile/${encodeURIComponent(post.author.handle)}/post/${encodeURIComponent(id)}`,
          content,
          likes: post.likeCount ?? null,
          reposts: post.repostCount ?? null,
          postedAt: readDate(post.record.createdAt),
        },
      ];
    });
  return { platform: "bluesky", status: "read", posts };
}

type XPosts = {
  data?: {
    id: string;
    text: string;
    created_at?: string;
    public_metrics?: { like_count?: number; retweet_count?: number };
  }[];
};

/** https://docs.x.com/x-api/posts/timelines */
async function readX(username: string, known: Known): Promise<SocialRead> {
  let accountId = known.xAccountId;
  if (!accountId) {
    const { data } = await signalSources.x.getJson<{ data?: { id: string } }>(
      `/2/users/by/username/${encodeURIComponent(username)}`
    );
    if (!data) return { platform: "x", status: "no_profile" };
    accountId = data.id;
  }
  const { data = [] } = await signalSources.x.getJson<XPosts>(
    `/2/users/${encodeURIComponent(accountId)}/tweets`,
    {
      exclude: "replies,retweets",
      max_results: String(FIRST_READ),
      "tweet.fields": "created_at,public_metrics",
      ...(known.lastXPost ? { since_id: known.lastXPost } : {}),
    }
  );
  return {
    platform: "x",
    status: "read",
    accountId,
    posts: data.map((post) => ({
      externalId: post.id,
      url: `https://x.com/${username}/status/${encodeURIComponent(post.id)}`,
      content: post.text,
      likes: post.public_metrics?.like_count ?? null,
      reposts: post.public_metrics?.retweet_count ?? null,
      postedAt: readDate(post.created_at),
    })),
  };
}

function readDate(value: string | undefined): Date | null {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  // Authors set this themselves on Bluesky, so it can lie in the future
  return date.getTime() > Date.now() ? new Date() : date;
}
