import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import Tabs from "../../../shared/components/Tabs";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import CompetitorFilter from "../components/CompetitorFilter";
import CompanyTab from "../components/company/CompanyTab";
import JobsTab from "../components/jobs/JobsTab";
import ReviewsTab from "../components/reviews/ReviewsTab";
import SocialTab from "../components/social/SocialTab";
import WebsiteTab from "../components/website/WebsiteTab";

const TABS = [
  { id: "website", label: "Website", Panel: WebsiteTab },
  { id: "jobs", label: "Hiring", Panel: JobsTab },
  { id: "reviews", label: "Reviews", Panel: ReviewsTab },
  { id: "social", label: "Social", Panel: SocialTab },
  { id: "company", label: "Company", Panel: CompanyTab },
] as const;

export default function SignalMonitorPage(): ReactElement {
  const { params, setParams } = useQueryParams();
  const competitorId = params.get("competitorId") ?? "";
  const { id, Panel } = TABS.find((tab) => tab.id === params.get("tab")) ?? TABS[0];

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <CompetitorFilter
          value={competitorId}
          onChange={(value) => setParams({ competitorId: value, page: "" })}
        />
        <Link
          to={`/app/signals/history${competitorId ? `?competitorId=${competitorId}` : ""}`}
          className="text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
        >
          View full history
        </Link>
      </div>

      <Tabs
        label="Signal type"
        tabs={[...TABS]}
        active={id}
        onChange={(tab) => setParams({ tab, department: "", status: "", tone: "", page: "" })}
      />
      <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="pt-6">
        <Panel competitorId={competitorId} />
      </div>
    </div>
  );
}
