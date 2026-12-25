import type { ReactElement } from "react";
import { MessageSquare } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import { useQueryParams } from "../../../../shared/hooks/useQueryParams";
import { useSocialSummary } from "../../hooks/useSocialSignals";
import NarrativeShiftAlert from "./NarrativeShiftAlert";
import SocialAccounts from "./SocialAccounts";
import SocialSignalFeed from "./SocialSignalFeed";

export default function SocialTab({ competitorId }: { competitorId: string }): ReactElement {
  const { params, setParams } = useQueryParams();
  const { summary, isLoading, error, refetch } = useSocialSummary(competitorId);
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  if (isLoading) return <Loader label="Loading social activity" />;
  if (error || !summary) return <ErrorState message={error ?? ""} onRetry={refetch} />;
  if (summary.accounts.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No social activity yet"
        description="Add a competitor to follow what it says in public."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {summary.shifts.map((shift) => (
        <NarrativeShiftAlert key={shift.id} shift={shift} />
      ))}
      <SocialAccounts accounts={summary.accounts} />
      <SocialSignalFeed
        competitorId={competitorId}
        page={page}
        onPageChange={(value) => setParams({ page: String(value) })}
      />
    </div>
  );
}
