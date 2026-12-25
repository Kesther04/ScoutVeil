import type { ReactElement } from "react";
import { ExternalLink, Newspaper } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Pagination from "../../../../shared/components/Pagination";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import { PRESS_PER_PAGE, usePressMentions } from "../../hooks/useCompanySignals";

type PressMentionListProps = {
  competitorId: string;
  page: number;
  onPageChange: (page: number) => void;
};

export default function PressMentionList({
  competitorId,
  page,
  onPageChange,
}: PressMentionListProps): ReactElement {
  const { mentions, total, isLoading, error, refetch } = usePressMentions(competitorId, page);

  if (isLoading) return <Loader label="Loading press mentions" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (mentions.length === 0) {
    return (
      <EmptyState
        icon={Newspaper}
        title="No press mentions yet"
        description="Press pages and news sites are checked every day."
      />
    );
  }
  return (
    <>
      <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
        {mentions.map((news) => (
          <li key={news.id} className="px-5 py-3.5">
            <a
              href={news.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-baseline gap-1.5 text-sm text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
            >
              {news.title}
              <ExternalLink className="w-3 h-3 shrink-0 text-[#94A3B8]" />
            </a>
            <p className="text-xs text-[#94A3B8] mt-1">
              {[
                competitorId ? null : news.competitorName,
                news.source === "gdelt" ? news.publisher : "Their own press page",
                news.occurredAt ? formatRelativeDate(news.occurredAt) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </li>
        ))}
      </ul>
      <Pagination page={page} pageSize={PRESS_PER_PAGE} total={total} onChange={onPageChange} />
    </>
  );
}
