import type { ReactElement } from "react";
import Button from "./Button";

type PaginationProps = {
  /** Starts at 1. */
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
};

/** Renders nothing when everything fits on one page. */
export default function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: PaginationProps): ReactElement | null {
  if (total <= pageSize) return null;
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 mt-4">
      <p className="text-xs text-[#94A3B8]">
        {first} to {last} of {total}
      </p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={last >= total}
          onClick={() => onChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
