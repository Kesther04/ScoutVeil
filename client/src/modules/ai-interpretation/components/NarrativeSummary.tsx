import type { ReactElement } from "react";
import type { Story } from "../types";
import CitedSignals from "./CitedSignals";

/** Signals of different kinds that together point somewhere. */
export default function NarrativeSummary({ stories }: { stories: Story[] }): ReactElement | null {
  if (stories.length === 0) return null;
  return (
    <section>
      <h4 className="text-xs text-[#94A3B8] mb-2">The bigger picture</h4>
      <ul className="flex flex-col gap-4">
        {stories.map((story) => (
          <li key={story.title}>
            <p className="text-sm font-medium text-[#E4E2ED]">{story.title}</p>
            <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1">{story.description}</p>
            <CitedSignals signals={story.signals} />
          </li>
        ))}
      </ul>
    </section>
  );
}
