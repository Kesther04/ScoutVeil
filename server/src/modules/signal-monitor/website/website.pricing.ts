import type { PricingPlan } from "./website.types";

const PRICE_PATTERN =
  /[$€£₦₹¥]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|NGN|€|£)(?!\w)/g;

const NO_PRICE =
  /^(?:custom(?: pricing)?|contact (?:us|sales)|talk to (?:us|sales)|let['’]s talk|get a quote|free(?: forever)?)$/i;

/** Names plans usually have, for pages that don't mark them up as headings. */
const COMMON_PLAN_NAMES =
  /^(?:free|starter|basic|hobby|personal|individual|solo|lite|essentials?|standard|plus|pro|professional|growth|teams?|business|premium|advanced|scale|ultimate|unlimited|enterprise|agency)(?: plan)?$/i;

/** "Business 20K $140/mo": one plan sold in several sizes. */
const PLAN_SIZE = / [\d.,]+[km]?\+?$/i;

/** Headings on pricing pages that aren't plans. */
const NOT_A_PLAN = /pricing|price|faq|question|compare|comparison|feature|testimonial|\?|:$/i;

/** How far below its name a plan's price can be. */
const MAX_LINES_TO_PRICE = 8;

/** Every distinct price in the text, in page order. */
export function extractPrices(text: string): string[] {
  return [...new Set((text.match(PRICE_PATTERN) ?? []).map((price) => price.replace(/\s/g, "")))];
}

/** Reads a pricing page's plans from its text: a plan name, followed shortly
 *  by a price. Only the first price counts, so "$49 / month, $39 billed
 *  yearly" is $49. */
export function extractPlans(text: string, headings: string[]): PricingPlan[] {
  const headingSet = new Set(headings.map((heading) => heading.toLowerCase()));
  const plans = new Map<string, PricingPlan>();
  let current: { name: string; linesLeft: number } | null = null;

  for (const line of text.split("\n")) {
    const price = extractPrices(line)[0];
    const isCommonName = COMMON_PLAN_NAMES.test(line);
    const isFreeTier = current !== null && NO_PRICE.test(line);

    // "Pro $29 / month" on a single line
    const inlineName = price ? line.split(PRICE_PATTERN)[0]!.replace(/[\s:–-]+$/, "") : "";
    if (
      price &&
      (COMMON_PLAN_NAMES.test(inlineName.replace(PLAN_SIZE, "")) ||
        isPlanHeading(inlineName, headingSet))
    ) {
      current = { name: inlineName.replace(/ plan$/i, ""), linesLeft: MAX_LINES_TO_PRICE };
    }

    if (!price && !isFreeTier && (isCommonName || isPlanHeading(line, headingSet))) {
      current = { name: line.replace(/ plan$/i, ""), linesLeft: MAX_LINES_TO_PRICE };
      continue;
    }
    if (!current) continue;

    const usable = price ?? (NO_PRICE.test(line) && COMMON_PLAN_NAMES.test(current.name) && line);
    if (usable) {
      const key = current.name.toLowerCase();
      // Comparison tables further down repeat the names
      if (!plans.has(key)) plans.set(key, { name: current.name, price: usable });
      current = null;
    } else if (--current.linesLeft <= 0) {
      current = null;
    }
  }
  return [...plans.values()];
}

function isPlanHeading(line: string, headings: Set<string>): boolean {
  return (
    headings.has(line.toLowerCase()) &&
    line.length <= 30 &&
    line.split(" ").length <= 4 &&
    /\p{L}/u.test(line) &&
    !NOT_A_PLAN.test(line)
  );
}
