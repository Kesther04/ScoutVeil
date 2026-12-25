import type { ReactElement } from "react";
import { ExternalLink, MessageSquare } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Pagination from "../../../../shared/components/Pagination";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import { POSTS_PER_PAGE, useSocialSignals } from "../../hooks/useSocialSignals";
import type { SocialPost } from "../../types";
import { PLATFORM_LABELS } from "./platforms";

type SocialSignalFeedProps = {
  competitorId: string;
  page: number;
  onPageChange: (page: number) => void;
};

export default function SocialSignalFeed({
  competitorId,
  page,
  onPageChange,
}: SocialSignalFeedProps): ReactElement {
  const { posts, total, isLoading, error, refetch } = useSocialSignals(competitorId, page);

  if (isLoading) return <Loader label="Loading posts" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (posts.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No posts yet"
        description="Accounts are checked twice a day. Their posts appear here."
      />
    );
  }
  return (
    <>
      <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
        {posts.map((post) => (
          <Post key={post.id} post={post} hideCompetitor={Boolean(competitorId)} />
        ))}
      </ul>
      <Pagination page={page} pageSize={POSTS_PER_PAGE} total={total} onChange={onPageChange} />
    </>
  );
}

function Post({
  post,
  hideCompetitor,
}: {
  post: SocialPost;
  hideCompetitor: boolean;
}): ReactElement {
  const details = [
    hideCompetitor ? null : post.competitorName,
    post.postedAt ? formatRelativeDate(post.postedAt) : null,
    post.likes ? `${post.likes} like${post.likes === 1 ? "" : "s"}` : null,
    post.reposts ? `${post.reposts} repost${post.reposts === 1 ? "" : "s"}` : null,
  ].filter(Boolean);

  return (
    <li className="px-5 py-4">
      <p className="text-sm text-[#E4E2ED] leading-relaxed whitespace-pre-line break-words line-clamp-6">
        {post.content}
      </p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#94A3B8] mt-2">
        <span>{details.join(" · ")}</span>
        <a
          href={post.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-[#E4E2ED] transition-colors"
        >
          {PLATFORM_LABELS[post.platform]}
          <ExternalLink className="w-3 h-3" />
        </a>
      </p>
    </li>
  );
}
