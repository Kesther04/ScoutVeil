import type { ReactElement } from "react";
import { MessageSquareText } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Select from "../../../../shared/components/Select";
import { useQueryParams } from "../../../../shared/hooks/useQueryParams";
import { useReviewSentiment } from "../../hooks/useReviewSentiment";
import ReviewList from "./ReviewList";
import ReviewSentimentCard from "./ReviewSentimentCard";

const TONE_OPTIONS = [
  { value: "", label: "All reviews" },
  { value: "negative", label: "Negative" },
  { value: "positive", label: "Positive" },
];

export default function ReviewsTab({ competitorId }: { competitorId: string }): ReactElement {
  const { params, setParams } = useQueryParams();
  const { summaries, isLoading, error, refetch } = useReviewSentiment(competitorId);
  const tone = TONE_OPTIONS.find(({ value }) => value === params.get("tone"))?.value ?? "";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  if (isLoading) return <Loader label="Loading review sentiment" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (summaries.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="No reviews yet"
        description="Add a competitor to follow what its customers say."
      />
    );
  }

  // The ones with something to show go first
  const sorted = [...summaries].sort((a, b) => b.total - a.total);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 2xl:grid-cols-2 items-start">
        {sorted.map((summary) => (
          <ReviewSentimentCard key={summary.competitorId} summary={summary} />
        ))}
      </div>
      {summaries.some(({ total }) => total > 0) && (
        <div className="mt-2">
          <Select
            label="Tone"
            value={tone}
            options={TONE_OPTIONS}
            onChange={(value) => setParams({ tone: value, page: "" })}
            className="mb-3"
          />
          <ReviewList
            competitorId={competitorId}
            tone={tone}
            page={page}
            onPageChange={(value) => setParams({ page: String(value) })}
          />
        </div>
      )}
    </div>
  );
}
