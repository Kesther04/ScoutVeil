import { useEffect, type ReactElement } from "react";
import { Radar } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import EmptyState from "../../../shared/components/EmptyState";
import Loader from "../../../shared/components/Loader";
import {
  ActionRecommendationCard,
  NarrativeSummary,
  ThreatScoreBreakdown,
} from "../../ai-interpretation";
import { useNarratives } from "../../ai-interpretation/hooks/useNarratives";
import { useRecommendations } from "../../ai-interpretation/hooks/useRecommendations";
import { useThreatScore } from "../../ai-interpretation/hooks/useThreatScore";
import ChangeHistoryTimeline from "../../signal-monitor/components/ChangeHistoryTimeline";
import { useChangeHistory } from "../../signal-monitor/hooks/useChangeHistory";
import CompetitorDetailsHeader from "../components/CompetitorDetailsHeader";
import { useCompetitor } from "../hooks/useCompetitor";
import { useCompetitors } from "../hooks/useCompetitors";
import { isWaitingForScan } from "../scanStatus";

const POLL_MS = 5_000;
const RECENT_COUNT = 30;
const ACTION_COUNT = 3;

export default function CompetitorDetailsPage(): ReactElement {
  const { competitorId = "" } = useParams<{ competitorId: string }>();
  const navigate = useNavigate();
  const { updateCompetitor, removeCompetitor } = useCompetitors();
  const { competitor, isLoading, error, refetch } = useCompetitor(competitorId);
  const history = useChangeHistory({ competitorId, limit: RECENT_COUNT });
  const { refetch: refetchHistory } = history;
  const { threatScore } = useThreatScore(competitorId);
  const { recommendations, setDone } = useRecommendations({
    competitorId,
    status: "open",
    limit: ACTION_COUNT,
  });
  const { narratives } = useNarratives(competitorId);

  // While a scan is on its way, keep checking so its result appears by itself.
  const isWaiting = competitor !== null && isWaitingForScan(competitor);
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => {
      refetch();
      refetchHistory();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [isWaiting, refetch, refetchHistory]);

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

  const hasAdvice = narratives.length > 0 || recommendations.length > 0;
  return (
    <div>
      <CompetitorDetailsHeader
        competitor={competitor}
        onTogglePause={async () => {
          await updateCompetitor(competitor.id, {
            status: competitor.status === "active" ? "paused" : "active",
          });
          refetch();
        }}
        onSaveProfiles={async (profiles) => {
          await updateCompetitor(competitor.id, { profiles });
          refetch();
        }}
        onRemove={async () => {
          await removeCompetitor(competitor.id);
          navigate("/app/competitors", { replace: true });
        }}
      />
      {threatScore && (
        <div className="mb-8">
          <ThreatScoreBreakdown score={threatScore} />
        </div>
      )}
      <div
        className={
          hasAdvice ? "grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start" : ""
        }
      >
        {hasAdvice && (
          <div className="flex flex-col gap-8 xl:order-last">
            <NarrativeSummary stories={narratives} />
            {recommendations.length > 0 && (
              <section>
                <h3 className="text-sm font-medium text-[#E4E2ED] mb-4">What you could do</h3>
                <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
                  {recommendations.map((recommendation) => (
                    <ActionRecommendationCard
                      key={recommendation.id}
                      recommendation={recommendation}
                      onSetDone={setDone}
                      hideCompetitor
                    />
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
        <section>
          <div className="flex items-baseline justify-between gap-3 mb-4">
            <h3 className="text-sm font-medium text-[#E4E2ED]">Change history</h3>
            {history.total > 0 && (
              <Link
                to={`/app/signals/history?competitorId=${competitorId}`}
                className="text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
              >
                {history.total > RECENT_COUNT
                  ? `See all ${history.total}`
                  : "Filter by type or date"}
              </Link>
            )}
          </div>
          <ChangeHistoryTimeline {...history} onRetry={refetchHistory} hideCompetitor />
        </section>
      </div>
    </div>
  );
}
