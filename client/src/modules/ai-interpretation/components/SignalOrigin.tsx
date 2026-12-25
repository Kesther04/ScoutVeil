import type { ReactElement } from "react";
import { ExternalLink } from "lucide-react";
import { formatDate } from "../../../shared/utils/formatDate";
import type { CitedSignal } from "../types";

/** When a signal was seen, and where. */
export default function SignalOrigin({ signal }: { signal: CitedSignal }): ReactElement {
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
