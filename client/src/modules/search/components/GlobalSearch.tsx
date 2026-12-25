import {
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { formatRelativeDate } from "../../../shared/utils/formatDate";
import { SIGNAL_LABELS } from "../../signal-monitor/labels";
import { MIN_SEARCH_LENGTH, useSearch } from "../hooks/useSearch";
import type { SearchResults } from "../types";

type Option = { key: string; to: string; title: string; detail?: string; isMono?: boolean };
type Group = { title: string; options: Option[] };

type GlobalSearchProps = {
  autoFocus?: boolean;
  /** Focus it when "/" is pressed anywhere on the page. */
  hasShortcut?: boolean;
  /** A result was opened, or Escape was pressed. */
  onDone?: () => void;
};

/** Finds competitors, their changes and their subdomains from any page. */
export default function GlobalSearch({
  autoFocus = false,
  hasShortcut = false,
  onDone,
}: GlobalSearchProps): ReactElement {
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const { results, error, isCurrent, retry } = useSearch(text);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  /** Enter was pressed before the results were in. */
  const openWhenReady = useRef(false);
  const id = useId();
  const navigate = useNavigate();

  const query = text.trim();
  const isShown = isOpen && query.length >= MIN_SEARCH_LENGTH;
  const groups = results ? toGroups(results, query) : [];
  const options = groups.flatMap((group) => group.options);
  const optionId = (index: number) => `${id}-option-${index}`;

  const finish = () => {
    openWhenReady.current = false;
    setText("");
    setIsOpen(false);
    inputRef.current?.blur();
    onDone?.();
  };
  const open = (option: Option | undefined) => {
    if (!option) return;
    navigate(option.to);
    finish();
  };

  useEffect(() => {
    if (!isCurrent || !openWhenReady.current) return;
    openWhenReady.current = false;
    open(options[0]);
  });

  useEffect(() => {
    if (!hasShortcut) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isTyping = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isTyping) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hasShortcut]);

  const move = (step: number) => {
    if (options.length === 0) return;
    const next = (activeIndex + step + options.length) % options.length;
    setActiveIndex(next);
    listRef.current?.querySelectorAll("[role=option]")[next]?.scrollIntoView({ block: "nearest" });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      // Once to empty it, once more to leave
      if (text) {
        setText("");
        setIsOpen(false);
        openWhenReady.current = false;
      } else finish();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (isShown) move(event.key === "ArrowDown" ? 1 : -1);
      else setIsOpen(true);
    } else if (event.key === "Enter" && query.length >= MIN_SEARCH_LENGTH) {
      event.preventDefault();
      setIsOpen(true);
      if (isCurrent) open(options[activeIndex]);
      else openWhenReady.current = true;
    }
  };

  const onBlur = (event: FocusEvent) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setIsOpen(false);
    openWhenReady.current = false;
  };

  return (
    <div className="relative w-full" role="search" onBlur={onBlur}>
      <Search
        aria-hidden
        className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
      />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label="Search competitors, changes and subdomains"
        aria-expanded={isShown}
        aria-controls={`${id}-results`}
        aria-autocomplete="list"
        aria-activedescendant={
          isShown && options.length > 0 && !error ? optionId(activeIndex) : undefined
        }
        placeholder="Search competitors, changes, subdomains"
        autoComplete="off"
        spellCheck={false}
        maxLength={100}
        autoFocus={autoFocus}
        value={text}
        onFocus={() => setIsOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setIsOpen(true);
          setActiveIndex(0);
          openWhenReady.current = false;
        }}
        onKeyDown={onKeyDown}
        className={`w-full bg-white/4 border border-white/10 rounded-lg pl-9 ${
          hasShortcut ? "pr-9" : "pr-3"
        } py-2 text-sm text-[#E4E2ED] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#E8A64A]/40`}
      />
      {hasShortcut && !text && (
        <kbd
          aria-hidden
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-white/10 px-1.5 text-[11px] leading-5 font-sans text-[#94A3B8] pointer-events-none"
        >
          /
        </kbd>
      )}

      {isShown && (
        <div
          ref={listRef}
          id={`${id}-results`}
          role="listbox"
          aria-label="Search results"
          aria-busy={!isCurrent}
          // Keeps the focus, and with it the arrow keys, in the text box
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full mt-2 max-h-[min(32rem,70vh)] overflow-y-auto rounded-xl border border-white/10 bg-[#12141D] shadow-2xl py-2"
        >
          {error && isCurrent ? (
            <p role="alert" className="px-4 py-3 text-sm text-[#94A3B8]">
              {error}{" "}
              <button type="button" onClick={retry} className="text-[#F0B96B] hover:underline">
                Try again
              </button>
            </p>
          ) : options.length === 0 ? (
            <p role="status" className="px-4 py-3 text-sm text-[#94A3B8] break-words">
              {isCurrent ? `Nothing found for “${query}”` : "Searching…"}
            </p>
          ) : (
            groups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title} className="pb-1">
                <p aria-hidden className="px-4 pt-2 pb-1 text-xs font-medium text-[#94A3B8]">
                  {group.title}
                </p>
                {group.options.map((option) => {
                  const index = options.indexOf(option);
                  return (
                    <Link
                      key={option.key}
                      id={optionId(index)}
                      to={option.to}
                      role="option"
                      aria-selected={index === activeIndex}
                      tabIndex={-1}
                      onMouseMove={() => setActiveIndex(index)}
                      onClick={(event) => {
                        // Opened in a new tab: leave the search as it is
                        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
                        finish();
                      }}
                      className={`block px-4 py-2 ${index === activeIndex ? "bg-white/6" : ""}`}
                    >
                      <span
                        className={`text-sm text-[#E4E2ED] line-clamp-2 break-words ${
                          option.isMono ? "font-mono" : ""
                        }`}
                      >
                        {option.title}
                      </span>
                      {option.detail && (
                        <span className="block text-xs text-[#94A3B8] mt-0.5 truncate">
                          {option.detail}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** Groups with nothing in them are left out. */
function toGroups({ competitors, signals, subdomains }: SearchResults, query: string): Group[] {
  const q = encodeURIComponent(query);
  const seeAll = (to: string, total: number, shown: number, what: string): Option[] =>
    total > shown ? [{ key: to, to, title: `See all ${total} ${what}` }] : [];

  return [
    {
      title: "Competitors",
      options: competitors.items.map(({ id, name, domain }) => ({
        key: id,
        to: `/app/competitors/${id}`,
        title: name,
        ...(domain === name ? {} : { detail: domain }),
      })),
    },
    {
      title: "Changes",
      options: [
        ...signals.items.map(({ id, summary, competitorName, type, detectedAt }) => ({
          key: id,
          // The list there starts with these same results
          to: `/app/signals/history?q=${q}#${id}`,
          title: summary,
          detail: `${competitorName}, ${SIGNAL_LABELS[type]}, ${formatRelativeDate(detectedAt)}`,
        })),
        ...seeAll(
          `/app/signals/history?q=${q}`,
          signals.total,
          signals.items.length,
          "matching changes"
        ),
      ],
    },
    {
      title: "Subdomains",
      options: [
        ...subdomains.items.map(({ id, competitorId, competitorName, hostname }) => ({
          key: id,
          to: `/app/osint?competitorId=${competitorId}&q=${encodeURIComponent(hostname)}`,
          title: hostname,
          detail: competitorName,
          isMono: true,
        })),
        ...seeAll(
          `/app/osint?q=${q}`,
          subdomains.total,
          subdomains.items.length,
          "matching subdomains"
        ),
      ],
    },
  ].filter(({ options }) => options.length > 0);
}
