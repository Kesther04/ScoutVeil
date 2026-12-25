import { useState, type ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import { THREAT_LABELS } from "../../../shared/constants/threatLevels";
import { formatRelativeDate } from "../../../shared/utils/formatDate";
import type { ThreatCategory, ThreatScore } from "../types";
import ThreatTrend from "./ThreatTrend";

const CATEGORY_LABELS: Record<ThreatCategory, string> = {
  pricing: "Pricing",
  messaging: "Messaging",
  company: "Company news",
  hiring: "Hiring",
  customers: "Customer sentiment",
  product: "Product activity",
  infrastructure: "Infrastructure",
};
const LEVEL_COLORS = {
  low: "text-[#E4E2ED]",
  medium: "text-[#E8C24A]",
  high: "text-[#E85A4A]",
} as const;
const SHORT_COUNT = 4;

/** A threat score with everything it's made of. */
export default function ThreatScoreBreakdown({ score }: { score: ThreatScore }): ReactElement {
  const [isExpanded, setIsExpanded] = useState(false);
  const { categories, signals, signalCount } = score.contributions;
  const listed = isExpanded ? signals : signals.slice(0, SHORT_COUNT);

  return (
    <section className="rounded-xl border border-white/10 bg-white/2 p-5">
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[3fr_2fr]">
        <div>
          <h3 className="text-xs text-[#94A3B8]">Threat score</h3>
          <p className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-medium text-[#E4E2ED] tabular-nums">
              {Math.round(score.score)}
            </span>
            <span className="text-sm text-[#94A3B8]">of 100</span>
            <span className={`text-sm font-medium ${LEVEL_COLORS[score.level]}`}>
              {THREAT_LABELS[score.level]}
            </span>
          </p>
          <p className="text-sm text-[#CBD5E1] leading-relaxed mt-3">{score.reasoning}</p>
        </div>
        <ThreatTrend history={score.history} />
      </div>

      {signals.length > 0 && (
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-[3fr_2fr] mt-6">
          <div>
            <h4 className="text-xs text-[#94A3B8] mb-2">
              {signalCount === 1 ? "The signal behind it" : `Biggest of ${signalCount} signals`}
            </h4>
            <ul className="flex flex-col gap-2.5">
              {listed.map((signal) => (
                <li key={signal.signalId} className="flex items-start gap-3 text-sm">
                  <span className="w-9 shrink-0 text-right tabular-nums text-[#94A3B8]">
                    {signal.share}%
                  </span>
                  <span className="min-w-0 text-[#E4E2ED] break-words">
                    {signal.summary}
                    <span className="text-xs text-[#94A3B8] whitespace-nowrap">
                      {" · "}
                      {formatRelativeDate(signal.detectedAt)}
                      {signal.sourceUrl && (
                        <a
                          href={signal.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open source"
                          className="inline-block align-middle ml-1.5 hover:text-[#E4E2ED]"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            {signals.length > SHORT_COUNT && (
              <button
                type="button"
                onClick={() => setIsExpanded((value) => !value)}
                className="text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors mt-3 ml-12"
              >
                {isExpanded ? "Show fewer" : `Show ${signals.length - SHORT_COUNT} more`}
              </button>
            )}
          </div>
          <div>
            <h4 className="text-xs text-[#94A3B8] mb-2">What it's about</h4>
            <ul className="flex flex-col gap-2">
              {categories.map(({ category, share }) => (
                <li key={category} className="grid grid-cols-[1fr_1fr_2.5rem] items-center gap-2">
                  <span className="text-sm text-[#E4E2ED]">{CATEGORY_LABELS[category]}</span>
                  <span
                    className="h-2 rounded-r bg-[#E8A64A]"
                    style={{ width: `${Math.max(2, share)}%` }}
                  />
                  <span className="text-xs text-right tabular-nums text-[#94A3B8]">{share}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
