import type { ReactElement } from "react";
import { Radar } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import { useWebsiteChanges } from "../../hooks/useWebsiteChanges";
import WebsiteChangeCard from "./WebsiteChangeCard";

export default function WebsiteTab({ competitorId }: { competitorId: string }): ReactElement {
  const { changes, isLoading, error, refetch } = useWebsiteChanges(
    competitorId ? { competitorId } : undefined
  );

  if (isLoading) return <Loader label="Loading website changes" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (changes.length === 0) {
    return (
      <EmptyState
        icon={Radar}
        title="No website changes yet"
        description="Homepages, pricing pages and blogs are checked every day. New prices, plans, headlines and posts appear here."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {changes.map((change) => (
        <WebsiteChangeCard key={change.id} change={change} hideCompetitor={Boolean(competitorId)} />
      ))}
    </div>
  );
}
