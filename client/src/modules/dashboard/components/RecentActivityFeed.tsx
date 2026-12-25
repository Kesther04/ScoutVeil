import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import ChangeHistoryTimeline from "../../signal-monitor/components/ChangeHistoryTimeline";
import type { useChangeHistory } from "../../signal-monitor/hooks/useChangeHistory";

type RecentActivityFeedProps = {
  history: ReturnType<typeof useChangeHistory>;
};

export default function RecentActivityFeed({ history }: RecentActivityFeedProps): ReactElement {
  return (
    <>
      <ChangeHistoryTimeline {...history} onRetry={history.refetch} />
      {history.total > history.entries.length && (
        <Link
          to="/app/signals/history"
          className="inline-block mt-4 text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
        >
          View full history
        </Link>
      )}
    </>
  );
}
