import type { Signal } from "@prisma/client";
import { weighSignal, type ThreatCategory } from "../../../shared/constants/signalTypes";
import { importance, toCited } from "../evidence";
import type { ComputedScore } from "../threat-score/threatscore.types";
import type { DigestAction, DigestContent } from "./digest.types";

const MAX_ITEMS = 4;

/** What's usually worth doing about each kind of change. */
const ACTIONS: Partial<Record<ThreatCategory, { title: string; detail: string }>> = {
  pricing: {
    title: "Compare your pricing page with theirs",
    detail:
      "Check how your plans hold up next to the change, and brief whoever talks to prospects.",
  },
  messaging: {
    title: "Check your own positioning against theirs",
    detail: "Read their new wording next to your homepage and decide where you want to differ.",
  },
  company: {
    title: "Prepare an answer to their news",
    detail: "Customers and prospects may bring it up, so agree on what you'll say.",
  },
  customers: {
    title: "Read their recent reviews",
    detail: "See what customers complain about or praise, and whether you have an answer to it.",
  },
  hiring: {
    title: "Look at what the new roles are for",
    detail: "Job descriptions often name the product or market a team is being built for.",
  },
};

/** A digest without a language model: the signals in their own words. Also
 *  used for weeks when nothing happened, where there's nothing to write. */
export function writeDigestByRules(
  company: string,
  signals: Signal[],
  score: ComputedScore
): Omit<DigestContent, "stories"> {
  const ranked = [...signals].sort((a, b) => importance(b) - importance(a));
  const top = ranked[0];
  if (!top) {
    return {
      headline: `A quiet week for ${company}`,
      summary: [{ text: "Nothing changed on any source ScoutVeil follows.", signals: [] }],
      reasoning: {
        text: score.reasoning,
        signals: score.contributions.signals.slice(0, 1).map(({ signalId, ...signal }) => ({
          id: signalId,
          type: signal.type,
          summary: signal.summary,
          detectedAt: signal.detectedAt,
          sourceUrl: signal.sourceUrl,
        })),
      },
      actions: [],
      writtenBy: "rules",
    };
  }

  const actions = new Map<ThreatCategory, DigestAction>();
  for (const signal of ranked.filter(({ severity }) => severity !== "LOW")) {
    const { category } = weighSignal(signal);
    const action = ACTIONS[category];
    if (!action) continue;
    const known = actions.get(category);
    if (known) known.signals.push(toCited(signal));
    else actions.set(category, { ...action, signals: [toCited(signal)] });
  }
  const rest = ranked.length - MAX_ITEMS;
  return {
    headline: `${ranked.length === 1 ? "One change" : `${ranked.length} changes`} at ${company} this week`,
    summary: [
      ...ranked
        .slice(0, MAX_ITEMS)
        .map((signal) => ({ text: signal.summary, signals: [toCited(signal)] })),
      ...(rest > 0
        ? [
            {
              text: `And ${rest} smaller change${rest === 1 ? "" : "s"}.`,
              signals: ranked.slice(MAX_ITEMS).map(toCited),
            },
          ]
        : []),
    ],
    reasoning: { text: score.reasoning, signals: [toCited(top)] },
    actions: [...actions.values()].slice(0, 3),
    writtenBy: "rules",
  };
}
