import { checkClaim, checkFiller, resolveRefs, type EvidenceItem } from "../evidence";
import type { ComputedScore } from "../threat-score/threatscore.types";
import { LIMITS, type DigestAnswer } from "./digest.prompt";
import type { DigestContent } from "./digest.types";

/** Everything wrong with an answer. The shape was already enforced by its
 *  schema; this is about whether it can be believed, and is worth reading. */
export function checkDigest(
  answer: DigestAnswer,
  evidence: EvidenceItem[],
  { company, score }: { company: string; score: ComputedScore }
): string[] {
  const facts = `${company} ${score.score} 100`;
  const { headline, summary, reasoning, actions } = answer;
  const everyRef = evidence.map(({ ref }) => ref);

  const problems = [
    ...checkClaim({ text: headline, signals: everyRef }, evidence, {
      maxWords: LIMITS.headlineWords,
      facts,
    }),
    ...summary.flatMap((item) =>
      checkClaim(item, evidence, { maxWords: LIMITS.summaryWords, facts, needsNew: true })
    ),
    ...checkClaim(reasoning, evidence, { maxWords: LIMITS.reasoningWords, facts }),
    ...actions.flatMap(({ title, detail, signals }) => [
      ...checkClaim({ text: title, signals }, evidence, {
        maxWords: LIMITS.actionTitleWords,
        facts,
      }),
      ...checkClaim({ text: detail, signals }, evidence, { maxWords: LIMITS.actionWords, facts }),
    ]),
  ];
  if (summary.length === 0) problems.push("The summary is empty.");
  if (summary.length > LIMITS.summaryItems) {
    problems.push(`The summary has more than ${LIMITS.summaryItems} items.`);
  }
  if (actions.length > LIMITS.actions) problems.push(`Give at most ${LIMITS.actions} actions.`);

  const texts = [headline, reasoning.text, ...summary.map(({ text }) => text)];
  problems.push(
    ...checkFiller([...texts, ...actions.flatMap(({ title, detail }) => [title, detail])])
  );
  return [...new Set(problems)];
}

/** Puts the real signals in place of the names the model used for them. */
export function parseDigest(
  { headline, summary, reasoning, actions }: DigestAnswer,
  evidence: EvidenceItem[]
): Omit<DigestContent, "stories" | "writtenBy"> {
  const back = (item: { text: string; signals: string[] }) => ({
    text: item.text,
    signals: resolveRefs(item.signals, evidence),
  });
  return {
    headline: headline.replace(/\.$/, ""),
    summary: summary.map(back),
    reasoning: back(reasoning),
    actions: actions
      // Models find something to do about anything, even a renewed certificate
      .filter(({ signals }) =>
        evidence.some(({ ref, signal }) => signals.includes(ref) && signal.severity !== "LOW")
      )
      .map(({ title, detail, signals }) => ({
        title: title.replace(/\.$/, ""),
        detail: detail,
        signals: resolveRefs(signals, evidence),
      })),
  };
}
