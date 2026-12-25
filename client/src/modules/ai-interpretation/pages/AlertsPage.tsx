import { useState, type ReactElement } from "react";
import { Bell, ListChecks } from "lucide-react";
import { getErrorMessage } from "../../../services/http";
import Button from "../../../shared/components/Button";
import EmptyState from "../../../shared/components/EmptyState";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import Pagination from "../../../shared/components/Pagination";
import Select from "../../../shared/components/Select";
import Tabs from "../../../shared/components/Tabs";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import ActionRecommendationCard from "../components/ActionRecommendationCard";
import AlertPreferencesForm from "../components/AlertPreferencesForm";
import AlertRow from "../components/AlertRow";
import { useAlerts } from "../hooks/useAlerts";
import { useRealTimeAlerts } from "../hooks/useRealTimeAlerts";
import { useRecommendations } from "../hooks/useRecommendations";

const PER_PAGE = 20;
const TABS = [
  { id: "alerts", label: "Alerts", Panel: AlertList },
  { id: "actions", label: "What to do", Panel: ActionList },
  { id: "preferences", label: "Preferences", Panel: AlertPreferencesForm },
] as const;
const STATUS_OPTIONS = [
  { value: "open", label: "Still to do" },
  { value: "done", label: "Done" },
];
const LIST_CLASSES = "rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5";

export default function AlertsPage(): ReactElement {
  const { params, setParams } = useQueryParams();
  const { id, Panel } = TABS.find((tab) => tab.id === params.get("tab")) ?? TABS[0];
  return (
    <div className="max-w-4xl">
      <Tabs
        label="Alerts"
        tabs={[...TABS]}
        active={id}
        onChange={(tab) => setParams({ tab, page: "", status: "" })}
      />
      <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="pt-6">
        <Panel />
      </div>
    </div>
  );
}

function usePage() {
  const { params, setParams } = useQueryParams();
  return {
    page: Math.max(1, Math.floor(Number(params.get("page"))) || 1),
    setPage: (page: number) => setParams({ page: String(page) }),
  };
}

function AlertList(): ReactElement {
  const { page, setPage } = usePage();
  const { alerts, total, isLoading, error, refetch } = useAlerts({ page, limit: PER_PAGE });
  const { unread, setRead, markAllRead } = useRealTimeAlerts();
  const [markError, setMarkError] = useState<string | null>(null);

  if (isLoading) return <Loader label="Loading alerts" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (total === 0) {
    return (
      <EmptyState
        icon={Bell}
        title="No alerts yet"
        description="When a competitor changes a price, raises money or does something else that matters, you read it here first."
      />
    );
  }
  return (
    <>
      {unread > 0 && (
        <div className="flex items-center justify-between gap-3 mb-4">
          <p className="text-sm text-[#94A3B8]">{unread} unread</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setMarkError(null);
              markAllRead().catch((err) => setMarkError(getErrorMessage(err)));
            }}
          >
            Mark all as read
          </Button>
        </div>
      )}
      {markError && (
        <p role="alert" className="text-sm text-[#E85A4A] mb-4">
          {markError}
        </p>
      )}
      <ul className={LIST_CLASSES}>
        {alerts.map((alert) => (
          <AlertRow key={alert.id} alert={alert} onSetRead={setRead} />
        ))}
      </ul>
      <Pagination page={page} pageSize={PER_PAGE} total={total} onChange={setPage} />
    </>
  );
}

function ActionList(): ReactElement {
  const { params, setParams } = useQueryParams();
  const status = params.get("status") === "done" ? "done" : "open";
  const { page, setPage } = usePage();
  const { recommendations, total, isLoading, error, refetch, setDone } = useRecommendations({
    status,
    page,
    limit: PER_PAGE,
  });

  return (
    <>
      <div className="mb-4">
        <Select
          label="Status"
          value={status}
          options={STATUS_OPTIONS}
          onChange={(value) => setParams({ status: value === "open" ? "" : value, page: "" })}
        />
      </div>
      {isLoading ? (
        <Loader label="Loading recommendations" />
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : total === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={status === "open" ? "Nothing to do right now" : "Nothing marked as done"}
          description={
            status === "open"
              ? "Every important change comes with a suggestion for what to do about it."
              : "What you mark as done is kept here."
          }
        />
      ) : (
        <>
          <ul className={LIST_CLASSES}>
            {recommendations.map((recommendation) => (
              <ActionRecommendationCard
                key={recommendation.id}
                recommendation={recommendation}
                onSetDone={setDone}
              />
            ))}
          </ul>
          <Pagination page={page} pageSize={PER_PAGE} total={total} onChange={setPage} />
        </>
      )}
    </>
  );
}
