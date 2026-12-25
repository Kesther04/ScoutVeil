import type { ReactElement } from "react";
import Button from "../../../shared/components/Button";
import DateField from "../../../shared/components/DateField";
import Pagination from "../../../shared/components/Pagination";
import SearchField from "../../../shared/components/SearchField";
import Select from "../../../shared/components/Select";
import { useQueryParams } from "../../../shared/hooks/useQueryParams";
import { startOfDay } from "../../../shared/utils/formatDate";
import ChangeHistoryTimeline from "../components/ChangeHistoryTimeline";
import CompetitorFilter from "../components/CompetitorFilter";
import { useChangeHistory } from "../hooks/useChangeHistory";
import { SIGNAL_LABELS } from "../labels";

const PER_PAGE = 50;

/** Kinds nothing detects yet are left out of the filter. */
const DETECTED_TYPES = [
  "website",
  "job_posting",
  "review",
  "social",
  "company",
  "subdomain",
  "ssl",
  "dns",
  "whois",
  "wayback",
  "techstack",
] as const;
const TYPE_OPTIONS = [
  { value: "", label: "All types" },
  ...DETECTED_TYPES.map((type) => ({ value: type as string, label: SIGNAL_LABELS[type] })),
];

export default function ChangeHistoryPage(): ReactElement {
  const { params, setParams } = useQueryParams();
  const competitorId = params.get("competitorId") ?? "";
  const type = TYPE_OPTIONS.find(({ value }) => value === params.get("type"))?.value ?? "";
  const q = params.get("q") ?? "";
  const from = readDay(params.get("from"));
  const to = readDay(params.get("to"));
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  const history = useChangeHistory({ competitorId, type, q, from, to, page, limit: PER_PAGE });
  const isFiltered = Boolean(competitorId || type || q || from || to);
  const setFilter = (updates: Record<string, string>) => setParams({ ...updates, page: "" });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <SearchField
          label="Search changes"
          placeholder="Search changes"
          value={q}
          onChange={(value) => setFilter({ q: value })}
          className="w-full sm:w-56"
        />
        <CompetitorFilter
          value={competitorId}
          onChange={(value) => setFilter({ competitorId: value })}
        />
        <Select
          label="Type"
          value={type}
          options={TYPE_OPTIONS}
          onChange={(value) => setFilter({ type: value })}
        />
        {/* Picking a start after the end moves the end along, and vice versa */}
        <DateField
          label="From"
          value={from}
          onChange={(value) => setFilter({ from: value, ...(to && value > to && { to: value }) })}
        />
        <DateField
          label="To"
          value={to}
          onChange={(value) =>
            setFilter({ to: value, ...(value && from > value && { from: value }) })
          }
        />
        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFilter({ competitorId: "", type: "", q: "", from: "", to: "" })}
          >
            Clear filters
          </Button>
        )}
      </div>

      {history.total > 0 && (
        <p className="text-sm text-[#94A3B8] mb-6">
          {history.total} {history.total === 1 ? "change" : "changes"}
        </p>
      )}
      <ChangeHistoryTimeline
        {...history}
        onRetry={history.refetch}
        hideCompetitor={Boolean(competitorId)}
        isFiltered={isFiltered}
      />
      <Pagination
        page={page}
        pageSize={PER_PAGE}
        total={history.total}
        onChange={(value) => setParams({ page: String(value) })}
      />
    </div>
  );
}

/** Addresses can be edited by hand, so anything but a real day is dropped. */
function readDay(value: string | null): string {
  return value && startOfDay(value) ? value : "";
}
