import type { ReactElement } from "react";
import { ShieldCheck } from "lucide-react";
import { describeOsintSource } from "../../../shared/constants/osintSources";

type OsintEvidenceBadgeProps = {
  /** The server's name for it, e.g. "Certificate logs". */
  source: string;
  /** Where anyone can check the finding for themselves. */
  href?: string | null;
};

/** Says that a finding was read passively, from which public source, and links
 *  to it. Goes on every OSINT finding. */
export default function OsintEvidenceBadge({
  source,
  href,
}: OsintEvidenceBadgeProps): ReactElement {
  const note = describeOsintSource(source);
  const content = (
    <>
      <ShieldCheck aria-hidden className="w-3 h-3 shrink-0" strokeWidth={1.75} />
      Public source: {source.replace(/^Public /, "")}
    </>
  );
  const className = "inline-flex items-center gap-1 text-xs text-[#94A3B8] whitespace-nowrap";

  if (!href) {
    return (
      <span title={note} className={className}>
        {content}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title={note}
      className={`${className} underline decoration-white/15 underline-offset-2 hover:text-[#E4E2ED] transition-colors`}
    >
      {content}
    </a>
  );
}
