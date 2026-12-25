import type { ReactElement } from "react";
import { Briefcase } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Select from "../../../../shared/components/Select";
import { DEPARTMENTS, UNSORTED } from "../../../../shared/constants/departments";
import { useQueryParams } from "../../../../shared/hooks/useQueryParams";
import { useDepartmentMix } from "../../hooks/useJobPostings";
import DepartmentBreakdownChart from "./DepartmentBreakdownChart";
import JobPostingList from "./JobPostingList";

const STATUS_OPTIONS = [
  { value: "", label: "Open roles" },
  { value: "closed", label: "Closed roles" },
];
const DEPARTMENT_OPTIONS = [
  { value: "", label: "All departments" },
  ...[...DEPARTMENTS, UNSORTED].map((name) => ({ value: name, label: name })),
];

export default function JobsTab({ competitorId }: { competitorId: string }): ReactElement {
  const { params, setParams } = useQueryParams();
  const { mix, isLoading, error, refetch } = useDepartmentMix(competitorId);
  const status = params.get("status") === "closed" ? "closed" : "open";
  const department =
    DEPARTMENT_OPTIONS.find(({ value }) => value === params.get("department"))?.value ?? "";
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);

  if (isLoading) return <Loader label="Loading hiring activity" />;
  if (error || !mix) return <ErrorState message={error ?? ""} onRetry={refetch} />;
  // Weeks exist as soon as any role was ever seen, open or closed
  if (mix.weeks.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title="No job postings yet"
        description="Careers pages and public job boards are checked every day. Open roles appear here, sorted by department."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {mix.departments.length > 0 && (
        <DepartmentBreakdownChart
          mix={mix}
          selected={status === "open" ? department : ""}
          onSelect={(value) => setParams({ department: value, status: "", page: "" })}
        />
      )}

      <div>
        <div className="flex flex-wrap gap-2 mb-3">
          <Select
            label="Status"
            value={status === "closed" ? "closed" : ""}
            options={STATUS_OPTIONS}
            onChange={(value) => setParams({ status: value, page: "" })}
          />
          <Select
            label="Department"
            value={department}
            options={DEPARTMENT_OPTIONS}
            onChange={(value) => setParams({ department: value, page: "" })}
          />
        </div>
        <JobPostingList
          competitorId={competitorId}
          department={department}
          status={status}
          page={page}
          onPageChange={(value) => setParams({ page: String(value) })}
        />
      </div>
    </div>
  );
}
