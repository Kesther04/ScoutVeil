import type { ReactElement } from "react";
import { Briefcase } from "lucide-react";
import EmptyState from "../../../../shared/components/EmptyState";
import ErrorState from "../../../../shared/components/ErrorState";
import Loader from "../../../../shared/components/Loader";
import Pagination from "../../../../shared/components/Pagination";
import { JOBS_PER_PAGE, useJobPostings } from "../../hooks/useJobPostings";
import type { JobStatus } from "../../types";
import JobPostingCard from "./JobPostingCard";

type JobPostingListProps = {
  competitorId: string;
  department: string;
  status: JobStatus;
  page: number;
  onPageChange: (page: number) => void;
};

export default function JobPostingList({
  onPageChange,
  ...filters
}: JobPostingListProps): ReactElement {
  const { postings, total, isLoading, error, refetch } = useJobPostings(filters);

  if (isLoading) return <Loader label="Loading roles" />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (postings.length === 0) {
    const where = filters.department ? ` in ${filters.department}` : "";
    return (
      <EmptyState
        icon={Briefcase}
        title={filters.status === "open" ? `No open roles${where}` : `No closed roles${where}`}
        description={
          filters.status === "open"
            ? "Careers pages and job boards are checked every day."
            : "When a role is taken down, it's kept here."
        }
      />
    );
  }

  return (
    <>
      <ul className="rounded-xl border border-white/10 bg-white/2 divide-y divide-white/5">
        {postings.map((posting) => (
          <JobPostingCard
            key={posting.id}
            posting={posting}
            hideCompetitor={Boolean(filters.competitorId)}
          />
        ))}
      </ul>
      <Pagination
        page={filters.page}
        pageSize={JOBS_PER_PAGE}
        total={total}
        onChange={onPageChange}
      />
    </>
  );
}
