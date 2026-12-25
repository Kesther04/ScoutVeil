import type { ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import type { ReviewSource, ReviewSourceStatus } from "../../types";

const NAMES: Record<ReviewSource, string> = {
  g2: "G2",
  capterra: "Capterra",
  trustpilot: "Trustpilot",
};

/** What stands in the way. Nothing to say when the site was read. */
const STATUS_NOTES: Partial<Record<ReviewSourceStatus, string>> = {
  waiting: "not checked yet",
  no_profile: "no page known",
  needs_key: "needs an API key",
  blocked: "turns automated visits away",
  resting: "turns automated visits away",
  not_allowed: "doesn't allow automated visits",
  failed: "couldn't be read last time",
};

type ReviewSourceBadgeProps = {
  source: ReviewSource;
  url: string | null;
  status?: ReviewSourceStatus;
};

/** Names a review site and links to the page there. */
export default function ReviewSourceBadge({
  source,
  url,
  status = "read",
}: ReviewSourceBadgeProps): ReactElement {
  const note = STATUS_NOTES[status];
  const label = (
    <span className={note ? "" : "text-[#E4E2ED]"}>
      {note ? `${NAMES[source]}: ${note}` : NAMES[source]}
    </span>
  );
  const className =
    "inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 text-xs text-[#94A3B8]";

  if (!url) return <span className={className}>{label}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className={`${className} hover:border-white/25 transition-colors`}
    >
      {label}
      <ExternalLink className="w-3 h-3" />
    </a>
  );
}
