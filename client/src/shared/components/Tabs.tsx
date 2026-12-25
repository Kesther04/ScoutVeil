import { useRef, type KeyboardEvent, type ReactElement } from "react";

type Tab<Id extends string> = { id: Id; label: string };

type TabsProps<Id extends string> = {
  tabs: Tab<Id>[];
  active: Id;
  onChange: (id: Id) => void;
  /** Names the group for screen readers. */
  label: string;
};

/** Pair with a panel: <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`}>. */
export default function Tabs<Id extends string>({
  tabs,
  active,
  onChange,
  label,
}: TabsProps<Id>): ReactElement {
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const index = tabs.findIndex((tab) => tab.id === active);
    const next = (index + step + tabs.length) % tabs.length;
    onChange(tabs[next].id);
    listRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  };

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="flex gap-6 overflow-x-auto [scrollbar-width:none] shadow-[inset_0_-1px_0_rgb(255_255_255/0.1)]"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          id={`tab-${tab.id}`}
          aria-selected={tab.id === active}
          aria-controls={`panel-${tab.id}`}
          tabIndex={tab.id === active ? 0 : -1}
          onClick={() => onChange(tab.id)}
          className={`border-b-2 py-2.5 text-sm whitespace-nowrap transition-colors ${
            tab.id === active
              ? "border-[#E8A64A] text-[#E4E2ED]"
              : "border-transparent text-[#94A3B8] hover:text-[#E4E2ED]"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
