import type { ReactElement } from "react";
import { MessageSquareText } from "lucide-react";
import Badge from "../../../../shared/components/Badge";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Pagination from "../../../../shared/components/Pagination";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import { REVIEWS_PER_PAGE, useReviews } from "../../hooks/useReviewSentiment";
import type { Review } from "../../types";
import ReviewSourceBadge from "./ReviewSourceBadge";
import { describeTone } from "./sentiment";

type ReviewListProps = {
  competitorId: string;
  tone: string;
  page: number;
  onPageChange: (page: number) => void;
};

export default function ReviewList({ onPageChange, ...filters }: ReviewListProps): ReactElement {
  const { reviews, total, isLoading, error, refetch } = useReviews(filters);

  if (isLoading) return <Loader label="Loading reviews" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (reviews.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title={filters.tone ? `No ${filters.tone} reviews` : "No reviews yet"}
        description="Review sites are checked every three days."
      />
    );
  }
  return (
    <>
      <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
        {reviews.map((review) => (
          <ReviewRow
            key={review.id}
            review={review}
            hideCompetitor={Boolean(filters.competitorId)}
          />
        ))}
      </ul>
      <Pagination
        page={filters.page}
        pageSize={REVIEWS_PER_PAGE}
        total={total}
        onChange={onPageChange}
      />
    </>
  );
}

function ReviewRow({
  review,
  hideCompetitor,
}: {
  review: Review;
  hideCompetitor: boolean;
}): ReactElement {
  const { label, tone } = describeTone(review.sentiment);
  const details = [
    hideCompetitor ? null : review.competitorName,
    review.rating === null ? null : `${review.rating} of 5`,
    review.reviewedAt ? formatRelativeDate(review.reviewedAt) : null,
  ].filter(Boolean);

  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-[#E4E2ED]">{review.title ?? "Review"}</span>
        <Badge tone={tone}>{label}</Badge>
        <span className="ml-auto">
          <ReviewSourceBadge source={review.source} url={review.url} />
        </span>
      </div>
      <p className="text-xs text-[#94A3B8] mt-1">{details.join(" · ")}</p>
      {review.content && (
        <p className="text-sm text-[#CBD5E1] mt-2 line-clamp-4 whitespace-pre-line">
          {review.content}
        </p>
      )}
    </li>
  );
}
