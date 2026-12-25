import type { ReactElement } from "react";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import { useQueryParams } from "../../../../shared/hooks/useQueryParams";
import { useCompanySignals } from "../../hooks/useCompanySignals";
import ExecutiveChangeCard from "./ExecutiveChangeCard";
import FundingUpdateCard from "./FundingUpdateCard";
import PressMentionList from "./PressMentionList";
import ShareOfVoiceChart from "./ShareOfVoiceChart";

export default function CompanyTab({ competitorId }: { competitorId: string }): ReactElement {
  const { params, setParams } = useQueryParams();
  const { summary, isLoading, error, refetch } = useCompanySignals(competitorId);
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  if (isLoading) return <Loader label="Loading company news" />;
  if (error || !summary) return <ErrorState message={error ?? ""} onRetry={refetch} />;

  return (
    <div className="flex flex-col gap-6">
      {summary.funding.length + summary.execChanges.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {summary.funding.map((news) => (
            <FundingUpdateCard key={news.id} news={news} />
          ))}
          {summary.execChanges.map((news) => (
            <ExecutiveChangeCard key={news.id} news={news} />
          ))}
        </div>
      )}
      <ShareOfVoiceChart shares={summary.shareOfVoice} />
      <section>
        <h3 className="text-sm font-medium text-[#E4E2ED] mb-3">In the press</h3>
        <PressMentionList
          competitorId={competitorId}
          page={page}
          onPageChange={(value) => setParams({ page: String(value) })}
        />
        <p className="text-xs text-[#94A3B8] mt-3">
          News coverage comes from{" "}
          <a
            href="https://www.gdeltproject.org/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-[#E4E2ED] transition-colors"
          >
            The GDELT Project
          </a>
          .
        </p>
      </section>
    </div>
  );
}
