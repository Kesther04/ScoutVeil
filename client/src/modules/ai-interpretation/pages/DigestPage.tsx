import type { ReactElement } from "react";
import { ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import Button from "../../../shared/components/Button";
import EmptyState from "../../../shared/components/EmptyState";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import { formatPeriod } from "../../../shared/utils/formatDate";
import WeeklyDigestCard from "../components/WeeklyDigestCard";
import { useWeeklyDigest } from "../hooks/useWeeklyDigest";

const STEP_CLASSES =
  "w-8 h-8 rounded-lg border border-white/10 bg-white/2 flex items-center justify-center text-[#94A3B8] " +
  "enabled:hover:bg-white/5 enabled:hover:text-[#E4E2ED] transition-colors disabled:opacity-40";

export default function DigestPage(): ReactElement {
  const { params, setParams } = useQueryParams();
  const periodEnd = params.get("week") ?? "";
  const goTo = (week: string | null) => setParams({ week: week ?? "" });
  const { issue, isLoading, error, refetch, create, createError, isStarting, progress } =
    useWeeklyDigest(periodEnd, goTo);

  if (isLoading) return <Loader label="Loading digest" fullHeight />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;

  const writeButton = (
    <Button
      variant={issue ? "secondary" : "primary"}
      size={issue ? "sm" : "md"}
      isLoading={isStarting || progress !== null}
      onClick={create}
    >
      {progress ? `Writing ${progress.written} of ${progress.count}` : "Write one now"}
    </Button>
  );
  const createProblem = createError && (
    <p role="alert" className="text-sm text-[#E85A4A]">
      {createError}
    </p>
  );

  if (!issue) {
    return (
      <EmptyState
        icon={Sparkles}
        title={progress ? "Your digest is being written" : "No digest yet"}
        description={
          progress
            ? "Each competitor appears here as soon as it's done."
            : "Every Monday you get a short read on what each competitor did, why it matters and what you could do about it."
        }
        action={
          <div className="flex flex-col items-center gap-3">
            {writeButton}
            {createProblem}
          </div>
        }
      />
    );
  }

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Earlier digest"
            disabled={!issue.previous}
            onClick={() => goTo(issue.previous)}
            className={STEP_CLASSES}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Later digest"
            disabled={!issue.next}
            onClick={() => goTo(issue.next)}
            className={STEP_CLASSES}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <h2 className="text-sm font-medium text-[#E4E2ED]">
          {formatPeriod(issue.periodStart, issue.periodEnd)}
        </h2>
        <div className="ml-auto">{writeButton}</div>
      </div>
      {createProblem && <div className="mb-4">{createProblem}</div>}
      <div className="flex flex-col gap-4">
        {issue.digests.map((digest) => (
          <WeeklyDigestCard key={digest.id} digest={digest} />
        ))}
      </div>
    </div>
  );
}
