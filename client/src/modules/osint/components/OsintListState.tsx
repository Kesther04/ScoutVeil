import type { ReactElement, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import EmptyState from "../../../shared/components/EmptyState";
import ErrorState from "../../../shared/components/ErrorState";
import Loader from "../../../shared/components/Loader";
import Pagination from "../../../shared/components/Pagination";
import type { OsintList } from "../hooks/useOsintList";

type OsintListStateProps = {
  list: OsintList<unknown>;
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
};

/** Loading, failed, empty and paged, the same way in every OSINT tab. */
export default function OsintListState({
  list,
  icon,
  emptyTitle,
  emptyDescription,
  children,
}: OsintListStateProps): ReactElement {
  if (list.isLoading) return <Loader label="Loading" />;
  if (list.error) return <ErrorState message={list.error} onRetry={list.refetch} />;
  if (list.items.length === 0) {
    return <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />;
  }
  return (
    <>
      {children}
      <Pagination
        page={list.page}
        pageSize={list.pageSize}
        total={list.total}
        onChange={list.setPage}
      />
    </>
  );
}
