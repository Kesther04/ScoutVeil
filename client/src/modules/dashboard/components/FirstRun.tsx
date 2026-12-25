import type { ReactElement } from "react";
import CompetitorForm from "../../competitors/components/CompetitorForm";
import { useCompetitors } from "../../competitors/hooks/useCompetitors";

const WHAT_HAPPENS = [
  {
    when: "In the first minutes",
    what: "ScoutVeil records how things are now: their website and prices, open roles, subdomains, the tools they use, reviews and posts.",
  },
  {
    when: "Every day",
    what: "It looks again and logs what changed, with a link to where it was seen.",
  },
  {
    when: "When something big happens",
    what: "A new price or a funding round reaches you right away, with a suggestion for what to do.",
  },
  {
    when: "Every Monday",
    what: "You get a one-minute read on what each competitor did and why it matters.",
  },
];

/** The dashboard before there's anything to show: one thing to do, and what
 *  comes of it. The summary reloads by itself once a competitor is added. */
export default function FirstRun({ name }: { name?: string }): ReactElement {
  const { addCompetitor } = useCompetitors();
  return (
    <div className="grid gap-x-16 gap-y-12 lg:grid-cols-2 lg:py-8">
      <section>
        <h2 className="text-2xl font-medium text-[#E4E2ED] leading-tight text-balance">
          {name ? `Welcome, ${name}. Who` : "Who"} do you want to keep an eye on?
        </h2>
        <p className="text-sm text-[#CBD5E1] leading-relaxed mt-3 mb-8 max-w-[55ch]">
          Start with the competitor your customers mention most. Their web address is all you need.
        </p>
        <div className="rounded-xl border border-white/10 bg-white/2 p-5">
          <CompetitorForm
            onSubmit={async (payload) => {
              await addCompetitor(payload);
            }}
          />
        </div>
        <p className="text-xs text-[#94A3B8] mt-3">
          Only public sources are read. They won't get a message or a sign-up from you.
        </p>
      </section>
      <section>
        <h3 className="text-sm font-medium text-[#E4E2ED] mb-5">What happens next</h3>
        <ol className="relative flex flex-col gap-6 border-l border-white/10 ml-1">
          {WHAT_HAPPENS.map(({ when, what }, index) => (
            <li key={when} className="relative pl-6">
              <span
                aria-hidden
                className={`absolute -left-1 top-1.5 w-2 h-2 rounded-full ${
                  index === 0 ? "bg-[#E8A64A]" : "bg-[#3A3F52]"
                }`}
              />
              <p className="text-sm font-medium text-[#E4E2ED]">{when}</p>
              <p className="text-sm text-[#CBD5E1] leading-relaxed mt-1 max-w-[60ch]">{what}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
