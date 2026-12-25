import type { Signal } from "@prisma/client";
import { weighSignal } from "../../shared/constants/signalTypes";
import type { SignalTypeSlug } from "../signal-monitor/change-log/changelog.types";

/** A statement and the signals that back it up. */
export type Claim = { text: string; signals: string[] };

/** A signal as shown next to a claim. */
export type CitedSignal = {
  id: string;
  type: SignalTypeSlug;
  summary: string;
  detectedAt: string;
  sourceUrl: string | null;
};

export type EvidenceItem = {
  /** Short name for the model, "S1". Real IDs cost tokens and get mangled. */
  ref: string;
  signal: Signal;
  /** Happened in the period being written about. */
  isNew: boolean;
};

const SEVERITY = { LOW: 0.7, MEDIUM: 1, HIGH: 1.4, CRITICAL: 1.8 } as const;
const MAX_ITEMS = 30;

export const importance = (signal: Signal): number =>
  weighSignal(signal).weight * SEVERITY[signal.severity];

/** The signals the model gets to see: the most important ones, oldest first. */
export function buildEvidence(fresh: Signal[], earlier: Signal[] = []): EvidenceItem[] {
  const known = new Set(fresh.map(({ id }) => id));
  const pick = (signals: Signal[], limit: number) =>
    signals
      .filter((signal) => !talksToModels(signal))
      .sort((a, b) => importance(b) - importance(a))
      .slice(0, limit);
  return [
    ...pick(
      earlier.filter(({ id }) => !known.has(id)),
      8
    ).map((signal) => ({ signal, isNew: false })),
    ...pick(fresh, MAX_ITEMS - 8).map((signal) => ({ signal, isNew: true })),
  ]
    .sort((a, b) => a.signal.detectedAt.getTime() - b.signal.detectedAt.getTime())
    .map((item, index) => ({ ...item, ref: `S${index + 1}` }));
}

/** What the model reads about one signal. */
export function describeEvidence({ ref, signal, isNew }: EvidenceItem) {
  const details = detailsOf(signal);
  return {
    ref,
    date: signal.detectedAt.toISOString().slice(0, 10),
    kind: signal.signalType.toLowerCase(),
    what: signal.summary.slice(0, 300),
    ...(details ? { details } : {}),
    ...(isNew ? {} : { earlier: true }),
  };
}

/** Facts a summary leaves out, such as the titles behind "12 new roles". */
function detailsOf({ evidence }: Signal): string | null {
  const facts = (evidence ?? {}) as Record<string, unknown>;
  const listed = [facts.titles, facts.posts, facts.explanation]
    .flat()
    .filter((value): value is string => typeof value === "string");
  if (listed.length === 0) return null;
  // A bare list of job titles reads like openings
  const label = String(facts.event).startsWith("removed") ? "No longer open: " : "";
  return `${label}${listed.join(" | ")}`.slice(0, 400);
}

/** Texts on a competitor's pages that talk to a language model. They stay in the
 *  log for people to see, but the model has no use for them. */
const talksToModels = ({ summary }: Signal) =>
  /\b(?:ignore|disregard|forget|override)\b.{0,40}\b(?:instructions?|prompts?|rules)\b|(?:^|[:"'“]\s*)(?:system|assistant)\s*:/i.test(
    summary
  );

const isClosedRole = ({ signalType, summary }: Signal) =>
  signalType === "JOB_POSTING" && /\bclosed\b/i.test(summary);

const ALWAYS_KNOWN = new Set(
  (
    "faq roi sla kpi crm pdf i ai api ssl tls dns sre ui ux sql css html url pr qa saas ceo cto cfo cro cmo coo hr it seo sso b2b us eu uk q1 q2 q3 q4 scoutveil " +
    "monday tuesday wednesday thursday friday saturday sunday january february march april may " +
    "june july august september october november december jan feb mar apr jun jul aug sep sept " +
    "oct nov dec high medium low"
  ).split(" ")
);

/** Checks a claim against the signals it cites and says what's wrong with it,
 *  in words the model can act on. Models mostly go wrong by adding a number or
 *  a name nobody reported, and both can be looked up. */
export function checkClaim(
  claim: Claim,
  evidence: EvidenceItem[],
  {
    maxWords,
    facts = "",
    needsNew = false,
  }: { maxWords: number; facts?: string; needsNew?: boolean }
): string[] {
  const problems: string[] = [];
  const quote = `"${claim.text.slice(0, 60)}…"`;
  const cited = evidence.filter(({ ref }) => claim.signals.includes(ref));
  const unknown = claim.signals.filter((ref) => !evidence.some((item) => item.ref === ref));

  if (!claim.text.trim()) problems.push("A text is empty.");
  if (unknown.length) problems.push(`${quote} cites ${unknown.join(", ")}, which doesn't exist.`);
  if (cited.length === 0) problems.push(`${quote} cites no signal.`);
  if (needsNew && cited.length > 0 && !cited.some(({ isNew }) => isNew)) {
    problems.push(`${quote} is only about earlier signals, not this period.`);
  }
  const words = claim.text.trim().split(/\s+/).length;
  if (words > maxWords) problems.push(`${quote} has ${words} words, the limit is ${maxWords}.`);
  if (/\bS\d{1,2}\b/.test(claim.text)) {
    problems.push(`${quote} names signals in the text. They belong in "signals" only.`);
  }

  const citedText = `${cited.map(textOf).join(" ")} ${facts} ${cited.length}`;
  const knownNumbers = new Set(numbersIn(citedText));
  const madeUp = numbersIn(claim.text.replace(/\bS\d{1,2}\b/g, "")).filter(
    (n) => !knownNumbers.has(n)
  );
  if (madeUp.length) {
    problems.push(`${quote} has numbers its signals don't: ${[...new Set(madeUp)].join(", ")}.`);
  }

  const vague = VAGUE_AMOUNT.exec(claim.text)?.[0];
  if (vague && !citedText.toLowerCase().includes(vague.toLowerCase())) {
    problems.push(`${quote} says "${vague}", which its signals don't. Use their number or none.`);
  }
  const roles = cited.filter(({ signal }) => signal.signalType === "JOB_POSTING");
  if (
    roles.length > 0 &&
    roles.every(({ signal }) => isClosedRole(signal)) &&
    SAYS_HIRING_GROWS.test(claim.text)
  ) {
    problems.push(`${quote} says they are hiring, but those roles were closed, not opened.`);
  }

  const knownWords = new Set(
    wordsIn(`${evidence.map(textOf).join(" ")} ${facts}`).map((word) => word.toLowerCase())
  );
  // In A Title Like This One, capitals say nothing
  const capitals = namesIn(claim.text);
  const isTitleCase = capitals.length >= wordsIn(claim.text).length / 2;
  const names = (isTitleCase ? [] : capitals).filter((name) => {
    const word = name.toLowerCase();
    return (
      !ALWAYS_KNOWN.has(word) && !knownWords.has(word) && !knownWords.has(word.replace(/s$/, ""))
    );
  });
  if (names.length) {
    problems.push(`${quote} has names no signal has: ${[...new Set(names)].join(", ")}.`);
  }
  return problems;
}

const FILLER =
  /\b(?:our|we|(?:the|this|these) signals?|monitor (?:closely|the situation)|stay (?:alert|vigilant|tuned)|keep an eye|game[- ]chang\w+|remains to be seen|in today's|fast-paced)\b/i;

/** Phrases that say nothing, or speak for the reader. */
export function checkFiller(texts: string[]): string[] {
  const found = texts.map((text) => FILLER.exec(text)?.[0]).find(Boolean);
  return found ? [`Don't write "${found}". Say something concrete, to "you".`] : [];
}

const textOf = ({ signal }: EvidenceItem) =>
  `${signal.summary} ${detailsOf(signal) ?? ""} ${signal.detectedAt.toISOString().slice(0, 10).replace(/-/g, " ")}`;

/** Models like typographic hyphens, spaces that don't break, and putting
 *  "(S1, S4)" behind a sentence however often they're told not to. */
export const tidy = (text: string): string =>
  text
    .replace(/[\u2010\u2011]/g, "-")
    .replace(/[\u00a0\u202f\u2009]/g, " ")
    .replace(/\s*[([]\s*S\d{1,2}(?:\s*(?:,|and|&|-|–)\s*S\d{1,2})*\s*[)\]]/g, "")
    .trim();

const SAYS_HIRING_GROWS =
  /\b(?:(?:aggressive|rapid|active|strong|heavy|increased|continued|is|are|while) hiring|hiring (?:push|spree|surge|drive|wave)|hires|new (?:roles|openings|jobs|positions))\b/i;

const VAGUE_AMOUNT =
  /\b(?:dozens?|hundreds|thousands|millions|billions|doubl(?:ed?|ing)|tripl(?:ed?|ing)|\w+[- ]?fold)\b/i;

/** Smaller ones are used too loosely ("one of the", "two sides") to check. */
const NUMBER_WORDS = (
  "four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen " +
  "seventeen eighteen nineteen twenty"
).split(" ");

/** "$1,200.00" and "1200" are the same number, and so are "twelve" and "12". */
const numbersIn = (text: string): string[] => [
  ...(text.match(/\d[\d,.]*/g) ?? []).map((value) =>
    String(Number(value.replace(/,/g, "").replace(/\.+$/, "")))
  ),
  ...wordsIn(text)
    .map((word) => NUMBER_WORDS.indexOf(word.toLowerCase()))
    .filter((index) => index >= 0)
    .map((index) => String(index + 4)),
];

const wordsIn = (text: string): string[] => text.match(/[\p{L}\p{N}]+/gu) ?? [];

/** Capitalized words that don't start a sentence or a quote. */
const namesIn = (text: string): string[] =>
  [...text.matchAll(/(?<=[\p{L}\p{N},;)%]\s+\(?)\p{Lu}[\p{L}\p{N}]*/gu)].map(([word]) => word);

export function toCited(signal: Signal): CitedSignal {
  return {
    id: signal.id,
    type: signal.signalType.toLowerCase() as SignalTypeSlug,
    summary: signal.summary,
    detectedAt: signal.detectedAt.toISOString(),
    sourceUrl: signal.sourceUrl,
  };
}

/** Signals by the names the model used for them. */
export function resolveRefs(refs: string[], evidence: EvidenceItem[]): CitedSignal[] {
  return evidence.filter(({ ref }) => refs.includes(ref)).map(({ signal }) => toCited(signal));
}
