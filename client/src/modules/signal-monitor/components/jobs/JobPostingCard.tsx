import type { ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import Badge from "../../../../shared/components/Badge";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import type { JobPosting } from "../../types";

type JobPostingCardProps = {
  posting: JobPosting;
  hideCompetitor?: boolean;
};

export default function JobPostingCard({
  posting,
  hideCompetitor = false,
}: JobPostingCardProps): ReactElement {
  const details = [
    hideCompetitor ? null : posting.competitorName,
    posting.department ?? "Unsorted",
    posting.location,
  ].filter(Boolean);

  return (
    <li className="flex items-start justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={posting.url}
            target="_blank"
            rel="noreferrer"
            className="group inline-flex items-center gap-1.5 text-sm text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
          >
            {posting.title}
            <ExternalLink className="w-3 h-3 shrink-0 text-[#94A3B8]" />
          </a>
          {posting.isEnterprise && <Badge tone="amber">Enterprise</Badge>}
        </div>
        <p className="text-xs text-[#94A3B8] mt-1">{details.join(" · ")}</p>
      </div>
      <span className="text-xs text-[#94A3B8] shrink-0 pt-0.5">{describeDate(posting)}</span>
    </li>
  );
}

function describeDate({ removedAt, postedAt }: JobPosting): string {
  if (removedAt) return `Closed ${formatRelativeDate(removedAt)}`;
  return postedAt ? `Posted ${formatRelativeDate(postedAt)}` : "Up before tracking began";
}
