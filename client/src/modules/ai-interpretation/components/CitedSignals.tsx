import { useId, useState, type ReactElement } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import type { CitedSignal } from "../types";

function Origin({ signal }: { signal: CitedSignal }): ReactElement {
  return (
    <span className="text-xs text-[#94A3B8] whitespace-nowrap">
      {formatDate(signal.detectedAt)}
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
  );
}

/** What a statement rests on, one click away. When `text` is the signal's own
 *  wording there's nothing to unfold, only where it came from. */
export default function CitedSignals({
  signals,
  text,
}: {
  signals: CitedSignal[];
  text?: string;
}): ReactElement | null {
  const [isOpen, setIsOpen] = useState(false);
  const id = useId();
  if (signals.length === 0) return null;
  if (signals.length === 1 && signals[0].summary === text) return <Origin signal={signals[0]} />;

  return (
    <div className="mt-1">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={id}
        onClick={() => setIsOpen((value) => !value)}
        className="inline-flex items-center gap-1 text-xs text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
      >
        <ChevronRight className={`w-3 h-3 transition-transform ${isOpen ? "rotate-90" : ""}`} />
        {signals.length === 1 ? "1 signal" : `${signals.length} signals`}
      </button>
      {isOpen && (
        <ul id={id} className="mt-1.5 ml-1.5 pl-3 border-l border-white/10 flex flex-col gap-1.5">
          {signals.map((signal) => (
            <li key={signal.id} className="text-xs text-[#CBD5E1] leading-relaxed break-words">
              {signal.summary}
              <span className="text-[#94A3B8]"> · </span>
              <Origin signal={signal} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
