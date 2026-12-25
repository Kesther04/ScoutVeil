import type { ReactElement } from "react";
import { ArrowRight, Compass } from "lucide-react";
import { formatRelativeDate } from "../../../../shared/utils/formatDate";
import type { NarrativeShift } from "../../types";

const percent = (share: number) => `${Math.round(share * 100)}%`;

/** A competitor's public messaging has changed direction. */
export default function NarrativeShiftAlert({ shift }: { shift: NarrativeShift }): ReactElement {
  return (
    <section className="rounded-xl border border-[#E8A64A]/30 bg-[#E8A64A]/5 p-5">
      <div className="flex items-start gap-3">
        <Compass
          aria-hidden
          strokeWidth={1.75}
          className="w-4 h-4 mt-0.5 shrink-0 text-[#F0B96B]"
        />
        <div className="min-w-0">
          <h3 className="text-sm font-medium text-[#E4E2ED]">
            {shift.competitorName} now talks about {shift.theme}
          </h3>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8] mt-1">
            <span>{percent(shift.before)} of their messages before</span>
            <ArrowRight className="w-3 h-3" aria-label="to" />
            <span className="text-[#E4E2ED]">{percent(shift.after)} in the last 30 days</span>
            <span>· noticed {formatRelativeDate(shift.detectedAt)}</span>
          </p>
          {shift.explanation && (
            <p className="text-sm text-[#CBD5E1] mt-3 leading-relaxed">{shift.explanation}</p>
          )}
          <ul className="flex flex-col gap-1.5 mt-3">
            {shift.examples.map(({ text, url }) => (
              <li key={text} className="text-sm text-[#CBD5E1]">
                {url ? (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#F0B96B] transition-colors"
                  >
                    “{text}”
                  </a>
                ) : (
                  `“${text}”`
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
