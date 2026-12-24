import { useEffect, type ReactElement } from "react";
import { Radar } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import EmptyState from "../../../shared/components/EmptyState";
import Loader from "../../../shared/components/Loader";
import ChangeHistoryTimeline from "../../signal-monitor/components/ChangeHistoryTimeline";
import { useWebsiteChanges } from "../../signal-monitor/hooks/useWebsiteChanges";
import CompetitorDetailsHeader from "../components/CompetitorDetailsHeader";
import { useCompetitor } from "../hooks/useCompetitor";
import { useCompetitors } from "../hooks/useCompetitors";
import { isScanning } from "../scanStatus";

const POLL_MS = 5_000;

export default function CompetitorDetailsPage(): ReactElement {
  const { competitorId = "" } = useParams<{ competitorId: string }>();
  const navigate = useNavigate();
  const { updateCompetitor, removeCompetitor } = useCompetitors();
  const { competitor, isLoading, error, refetch } = useCompetitor(competitorId);
  const {
    changes,
    isLoading: isLoadingChanges,
    error: changesError,
    refetch: refetchChanges,
  } = useWebsiteChanges({ competitorId });

  // While a scan is on its way, keep checking so its result appears by itself.
  const isWaitingForScan =
    competitor?.status === "active" && (!competitor.lastScan || isScanning(competitor));
  useEffect(() => {
    if (!isWaitingForScan) return;
    const timer = setInterval(() => {
      refetch();
      refetchChanges();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isWaitingForScan, refetch, refetchChanges]);

  if (isLoading) return <Loader label="Loading competitor" fullHeight />;

  if (error || !competitor) {
    return (
      <EmptyState
        icon={Radar}
        title="Couldn't load this competitor"
        description="It may have been removed."
      />
    );
  }

  return (
    <div className="max-w-4xl">
      <CompetitorDetailsHeader
        competitor={competitor}
        onTogglePause={async () => {
          await updateCompetitor(competitor.id, {
            status: competitor.status === "active" ? "paused" : "active",
          });
          refetch();
        }}
        onRemove={async () => {
          await removeCompetitor(competitor.id);
          navigate("/app/competitors", { replace: true });
        }}
      />
      <h3 className="text-sm font-medium text-[#E4E2ED] mb-4">Change history</h3>
      <ChangeHistoryTimeline
        changes={changes}
        isLoading={isLoadingChanges}
        error={changesError}
        hideCompetitor
      />
    </div>
  );
}
