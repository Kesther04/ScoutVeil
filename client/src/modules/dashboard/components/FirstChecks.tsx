import type { ReactElement } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { describeLastScan, isWaitingForScan, listScanProblems } from "../../competitors/scanStatus";
import type { Competitor } from "../../competitors/types";

const ALREADY_KNOWN = [
  { label: "Open roles", to: "/app/signals?tab=jobs" },
  { label: "Reviews", to: "/app/signals?tab=reviews" },
  { label: "Posts", to: "/app/signals?tab=social" },
  { label: "Subdomains", to: "/app/osint" },
  { label: "Tools they use", to: "/app/osint?tab=techstack" },
  { label: "Older versions of their site", to: "/app/osint?tab=archive" },
];

/** In place of recent activity until the first change. Nothing has changed
 *  yet, but plenty can already be looked at. */
export default function FirstChecks({ competitors }: { competitors: Competitor[] }): ReactElement {
  const isWaiting = competitors.some(isWaitingForScan);
  return (
    <div className="rounded-xl border border-white/10 bg-white/2 p-5">
      <p className="text-sm font-medium text-[#E4E2ED]">
        {isWaiting ? "The first checks are running" : "No changes yet"}
      </p>
      <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1 max-w-[70ch]">
        {isWaiting
          ? "This takes a few minutes. They record how things are now, so later changes stand out."
          : "The first checks recorded how things are now. Anything that changes from here on is listed here."}
      </p>
      <ul className="flex flex-col gap-2.5 mt-4">
        {competitors.map((competitor) => (
          <li key={competitor.id} className="text-sm">
            <span className="flex flex-wrap items-center justify-between gap-x-4">
              <Link
                to={`/app/competitors/${competitor.id}`}
                className="text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
              >
                {competitor.name || competitor.domain}
              </Link>
              <span className="flex items-center gap-2 text-xs text-[#94A3B8]">
                {isWaitingForScan(competitor) && (
                  <span className="h-3 w-3 rounded-full border-2 border-white/10 border-t-[#E8A64A] animate-spin" />
                )}
                {describeLastScan(competitor)}
              </span>
            </span>
            {listScanProblems(competitor).map((problem) => (
              <span key={problem} className="block text-xs text-[#E8C24A] mt-0.5">
                {problem}
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p className="text-xs text-[#94A3B8] mt-6 mb-2">Worth a look meanwhile</p>
      <ul className="grid sm:grid-cols-2 gap-x-6">
        {ALREADY_KNOWN.map(({ label, to }) => (
          <li key={to}>
            <Link
              to={to}
              className="group flex items-center justify-between py-1.5 text-sm text-[#E4E2ED] hover:text-[#F0B96B] transition-colors"
            >
              {label}
              <ArrowRight className="w-3.5 h-3.5 text-[#94A3B8] group-hover:text-[#F0B96B] transition-colors" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
