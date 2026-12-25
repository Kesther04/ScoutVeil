import type { ReactElement } from "react";
import Tabs from "../../../shared/components/Tabs";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import CompetitorFilter from "../../signal-monitor/components/CompetitorFilter";
import DNSChangeLog from "../components/DNSChangeLog";
import SSLCertTimeline from "../components/SSLCertTimeline";
import SubdomainDiscoveryList from "../components/SubdomainDiscoveryList";
import TechStackFingerprint from "../components/TechStackFingerprint";
import WaybackDiffViewer from "../components/WaybackDiffViewer";
import WhoisHistory from "../components/WhoisHistoryCard";

const TABS = [
  { id: "subdomains", label: "Subdomains", Panel: SubdomainDiscoveryList },
  { id: "certificates", label: "Certificates", Panel: SSLCertTimeline },
  { id: "dns", label: "DNS", Panel: DNSChangeLog },
  { id: "registration", label: "Domain registration", Panel: WhoisHistory },
  { id: "techstack", label: "Tech stack", Panel: TechStackFingerprint },
  { id: "archive", label: "Past versions", Panel: WaybackDiffViewer },
] as const;

export default function OsintPage(): ReactElement {
  const { params, setParams } = useQueryParams();
  const competitorId = params.get("competitorId") ?? "";
  const { id, Panel } = TABS.find((tab) => tab.id === params.get("tab")) ?? TABS[0];

  return (
    <div className="max-w-4xl">
      <div className="mb-4">
        <CompetitorFilter
          value={competitorId}
          onChange={(value) => setParams({ competitorId: value, page: "" })}
        />
      </div>
      <Tabs
        label="Kind of record"
        tabs={[...TABS]}
        active={id}
        onChange={(tab) => setParams({ tab, show: "", page: "" })}
      />
      <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} className="pt-6">
        <Panel competitorId={competitorId} />
      </div>
    </div>
  );
}
