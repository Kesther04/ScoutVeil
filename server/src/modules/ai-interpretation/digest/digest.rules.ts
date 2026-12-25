import type { Signal } from "@prisma/client";
import { weighSignal, type ThreatCategory } from "../../../shared/constants/signalTypes";
import { defaultActionFor } from "../default-actions";
import { importance, toCited } from "../evidence";
import type { ComputedScore } from "../threat-score/threatscore.types";
import type { DigestAction, DigestContent } from "./digest.types";

const MAX_ITEMS = 4;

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
    const known = actions.get(category);
    if (known) known.signals.push(toCited(signal));
    else actions.set(category, { ...defaultActionFor(signal), signals: [toCited(signal)] });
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
