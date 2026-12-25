import type { ReactElement } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { ThreatScoreBadge, type ThreatScore } from "../../ai-interpretation";

/** The competitor to look at first. */
export default function TopThreatCard({ score }: { score: ThreatScore }): ReactElement {
  return (
    <Link
      to={`/app/competitors/${score.competitorId}`}
      className="group block rounded-xl border border-white/10 bg-white/2 hover:bg-white/4 transition-colors p-5"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <h3 className="text-sm text-[#94A3B8]">Top threat</h3>
        <span className="text-sm font-medium text-[#E4E2ED]">{score.competitorName}</span>
        <ThreatScoreBadge threat={score} />
        <ArrowRight className="w-4 h-4 ml-auto text-[#94A3B8] group-hover:text-[#E4E2ED] transition-colors" />
      </div>
      <p className="text-sm text-[#CBD5E1] leading-relaxed mt-2.5">{score.reasoning}</p>
    </Link>
  );
}
