import type { ReactElement } from "react";
import { Network } from "lucide-react";
import Badge from "../../../shared/components/Badge";
import SearchField from "../../../shared/components/SearchField";
import Select from "../../../shared/components/Select";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import { formatRelativeDate } from "../../../shared/utils/formatDate";
import { useSubdomains } from "../hooks/useSubdomains";
import type { Subdomain } from "../types";
import OsintEvidenceBadge from "./OsintEvidenceBadge";
import OsintListState from "./OsintListState";

export default function SubdomainDiscoveryList({
  competitorId,
}: {
  competitorId: string;
}): ReactElement {
  const { params, setParams } = useQueryParams();
  const onlyNew = params.get("show") === "new";
  const q = params.get("q") ?? "";
  const list = useSubdomains(competitorId, onlyNew, q);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <SearchField
          label="Search subdomains"
          placeholder="Search subdomains"
          value={q}
          onChange={(value) => setParams({ q: value, page: "" })}
          className="w-full sm:w-64"
        />
        <Select
          label="Show"
          value={onlyNew ? "new" : ""}
          options={[
            { value: "", label: "All subdomains" },
            { value: "new", label: "New in the last 2 weeks" },
          ]}
          onChange={(value) => setParams({ show: value, page: "" })}
        />
        {!list.isLoading && !onlyNew && list.total > 0 && (
          <p className="text-sm text-[#94A3B8]">
            {list.total} found, {list.newCount} new
          </p>
        )}
      </div>
      <OsintListState
        list={list}
        icon={Network}
        emptyTitle={
          q ? "No subdomain matches" : onlyNew ? "No new subdomains" : "No subdomains yet"
        }
        emptyDescription={
          q
            ? `None of the names found so far contain “${q}”.`
            : onlyNew
              ? "Certificate logs are read every day. New names appear here for two weeks."
              : "Every certificate a competitor gets is published in public logs. The names in them appear here after the first scan."
        }
      >
        <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
          {list.items.map((subdomain) => (
            <SubdomainRow
              key={subdomain.id}
              subdomain={subdomain}
              hideCompetitor={Boolean(competitorId)}
            />
          ))}
        </ul>
      </OsintListState>
    </>
  );
}

function SubdomainRow({
  subdomain,
  hideCompetitor,
}: {
  subdomain: Subdomain;
  hideCompetitor: boolean;
}): ReactElement {
  const { hostname, hint, isNew, isActive, firstCertAt, firstSeenAt } = subdomain;
  return (
    <li className="px-4 sm:px-5 py-3.5">
      <div className="flex flex-wrap items-center gap-2">
        {/* Not a link: opening it would mean visiting a place they never announced */}
        <span className="font-mono text-sm text-[#E4E2ED] break-all">{hostname}</span>
        {isNew && <Badge tone="amber">New</Badge>}
        {!isActive && <Badge>No valid certificate</Badge>}
      </div>
      {hint && <p className="text-sm text-[#94A3B8] mt-1">Looks like {hint}</p>}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-[#94A3B8]">
        {!hideCompetitor && <span className="text-[#E4E2ED]">{subdomain.competitorName}</span>}
        <span>First certificate {formatRelativeDate(firstCertAt ?? firstSeenAt)}</span>
        <OsintEvidenceBadge source="Certificate logs" href={subdomain.sourceUrl} />
      </div>
    </li>
  );
}
