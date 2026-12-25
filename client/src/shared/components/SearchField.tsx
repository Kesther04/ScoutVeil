import { useEffect, useRef, useState, type ReactElement } from "react";
import { Search, X } from "lucide-react";

type SearchFieldProps = {
  /** Names the field for screen readers. */
  label: string;
  placeholder: string;
  value: string;
  /** Called once typing pauses, or right away when cleared. */
  onChange: (value: string) => void;
  className?: string;
};

const PAUSE_MS = 300;

/** Filters a list by text. */
export default function SearchField({
  label,
  placeholder,
  value,
  onChange,
  className = "",
}: SearchFieldProps): ReactElement {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState(value);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Changed from outside, e.g. "Clear filters". Our own changes coming back
  // are ignored, so they never undo what was typed in the meantime.
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) {
      setSent(value);
      setDraft(value);
    }
  }

  const send = (next: string) => {
    setSent(next);
    onChange(next);
  };
  const change = (next: string) => {
    setDraft(next);
    clearTimeout(timer.current);
    if (next === "") send("");
    else timer.current = window.setTimeout(() => send(next.trim()), PAUSE_MS);
  };

  return (
    <div className={`relative ${className}`}>
      <Search
        aria-hidden
        className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
      />
      <input
        type="text"
        aria-label={label}
        placeholder={placeholder}
        maxLength={100}
        value={draft}
        onChange={(event) => change(event.target.value)}
        className="w-full rounded-lg border border-white/10 bg-[#12141D] pl-9 pr-9 py-2 text-sm text-[#E4E2ED] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E8A64A]/50"
      />
      {draft && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => change("")}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#94A3B8] hover:text-[#E4E2ED] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
