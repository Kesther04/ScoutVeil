import type { ReactElement, ReactNode } from "react";
import { Activity, Bell, ListChecks, Users } from "lucide-react";
import { Link } from "react-router-dom";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import { ActionRecommendationCard } from "../../ai-interpretation";
import { useRealTimeAlerts } from "../../ai-interpretation/hooks/useRealTimeAlerts";
import { useRecommendations } from "../../ai-interpretation/hooks/useRecommendations";
import { useThreatScores } from "../../ai-interpretation/hooks/useThreatScore";
import { useAuth } from "../../auth";
import { useCompetitors } from "../../competitors/hooks/useCompetitors";
import { useChangeHistory } from "../../signal-monitor/hooks/useChangeHistory";
import CompetitorOverviewGrid from "../components/CompetitorOverviewGrid";
import FirstChecks from "../components/FirstChecks";
import FirstRun from "../components/FirstRun";
import RecentActivityFeed from "../components/RecentActivityFeed";
import StatCard from "../components/StatCard";
import TopThreatCard from "../components/TopThreatCard";
import { useDashboardSummary } from "../hooks/useDashboardSummary";

const RECENT_COUNT = 10;
const ACTION_COUNT = 3;

export default function DashboardPage(): ReactElement {
  const { user } = useAuth();
  const { summary, isLoading, error, refetch } = useDashboardSummary();
  const { competitors, organization } = useCompetitors();
  const history = useChangeHistory({ limit: RECENT_COUNT });
  // The page is useful without these, so their errors stay quiet
  const { threatScores } = useThreatScores();
  const { unread } = useRealTimeAlerts();
  const actions = useRecommendations({ status: "open", limit: ACTION_COUNT });
  const topThreat = threatScores[0];

  if (isLoading) return <Loader label="Loading dashboard" fullHeight />;
  if (error || !summary) return <ErrorState message={error ?? ""} onRetry={refetch} />;
  if (summary.totalCompetitors === 0) return <FirstRun name={user?.fullName.split(" ")[0]} />;

  const hasNoChanges = !history.isLoading && !history.error && history.total === 0;
  const limit = organization?.competitorLimit;

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          icon={Users}
          label={summary.totalCompetitors === 1 ? "Competitor tracked" : "Competitors tracked"}
          value={summary.totalCompetitors}
          to="/app/competitors"
        />
        <StatCard
          icon={Activity}
          label="Changes this week"
          value={summary.changesThisWeek}
          to="/app/signals/history"
        />
        <StatCard icon={Bell} label="Unread alerts" value={unread} to="/app/alerts" />
        <StatCard
          icon={ListChecks}
          label="Still to do"
          value={actions.total}
          to="/app/alerts?tab=actions"
        />
      </div>

      <div className="grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
        <div className="flex flex-col gap-8">
          {topThreat && topThreat.score > 0 && <TopThreatCard score={topThreat} />}

          <Section title="Your competitors">
            <CompetitorOverviewGrid
              competitors={summary.competitors}
              canAdd={limit === undefined || summary.totalCompetitors < limit}
            />
          </Section>

          {actions.recommendations.length > 0 && (
            <Section
              title="What you could do"
              link={
                actions.total > ACTION_COUNT
                  ? { label: `See all ${actions.total}`, to: "/app/alerts?tab=actions" }
                  : undefined
              }
            >
              <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
                {actions.recommendations.map((recommendation) => (
                  <ActionRecommendationCard
                    key={recommendation.id}
                    recommendation={recommendation}
                    onSetDone={actions.setDone}
                  />
                ))}
              </ul>
            </Section>
          )}
        </div>

        <Section title={hasNoChanges ? "Getting started" : "Recent activity"}>
          {hasNoChanges ? (
            <FirstChecks competitors={competitors} />
          ) : (
            <RecentActivityFeed history={history} />
          )}
        </Section>
      </div>
    </div>
  );
}

function Section({
  title,
  link,
  children,
}: {
  title: string;
  link?: { label: string; to: string };
  children: ReactNode;
}): ReactElement {
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3 mb-4">
        <h3 className="text-sm font-medium text-[#E4E2ED]">{title}</h3>
        {link && (
          <Link
            to={link.to}
            className="text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
