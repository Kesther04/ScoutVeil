import type { ReactElement } from "react";
import { Link } from "react-router-dom";
import type { Digest } from "../types";
import CitedSignals from "./CitedSignals";
import NarrativeSummary from "./NarrativeSummary";
import ThreatScoreBadge from "./ThreatScoreBadge";

function changeText(change: number | null): string | null {
  const points = Math.round(change ?? 0);
  if (points === 0) return null;
  return points > 0 ? `up ${points}` : `down ${-points}`;
}

/** One competitor's week. A quiet one stays small. */
export default function WeeklyDigestCard({ digest }: { digest: Digest }): ReactElement {
  const { headline, summary, reasoning, actions, stories } = digest.content;
  const change = changeText(digest.scoreChange);

  return (
    <article className="rounded-xl border border-white/10 bg-white/2 p-5">
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
        <Link
          to={`/app/competitors/${digest.competitorId}`}
          className="text-sm text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
        >
          {digest.competitorName}
        </Link>
        <ThreatScoreBadge threat={digest} />
        {change && <span className="text-xs text-[#94A3B8] tabular-nums">{change}</span>}
      </div>
      <h3 className="text-lg font-medium text-[#E4E2ED] leading-snug mt-2 break-words">
        {headline}
      </h3>

      <ul className="flex flex-col gap-3 mt-3">
        {summary.map((item) => (
          <li key={item.text}>
            <p className="text-sm text-[#E4E2ED] leading-relaxed break-words">{item.text}</p>
            <CitedSignals signals={item.signals} text={item.text} />
          </li>
        ))}
      </ul>

      {digest.signalCount > 0 && (
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 mt-6 pt-5 border-t border-white/5">
          {actions.length > 0 && (
            <section>
              <h4 className="text-xs text-[#94A3B8] mb-2">What you could do</h4>
              <ul className="flex flex-col gap-4">
                {actions.map((action) => (
                  <li key={action.title}>
                    <p className="text-sm font-medium text-[#E4E2ED]">{action.title}</p>
                    <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1">{action.detail}</p>
                    <CitedSignals signals={action.signals} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-col gap-6">
            <NarrativeSummary stories={stories} />
            <section>
              <h4 className="text-xs text-[#94A3B8] mb-2">Why this score</h4>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">{reasoning.text}</p>
              <CitedSignals signals={reasoning.signals} />
            </section>
          </div>
        </div>
      )}
    </article>
  );
}
