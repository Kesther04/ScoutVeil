import { createHash } from "crypto";
import type { ThreatLevel } from "@prisma/client";
import { diffText, hasMeaningfulChange, type TextDiffResult } from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";

export function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export type PageChange = {
  diff: TextDiffResult;
  summary: string;
  severity: ThreatLevel;
};

const PRICE_PATTERN =
  /(?:[$€£₦₹¥]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|NGN)\b)/g;

/** Compares a page's text with the previous snapshot. Returns null when
 *  nothing but whitespace changed. */
export function detectChange(
  pageType: WebsitePageType,
  previousText: string,
  nextText: string
): PageChange | null {
  const diff = diffText(previousText, nextText);
  if (!hasMeaningfulChange(diff)) return null;

  const label = pageType === "pricing" ? "Pricing page" : "Homepage";
  const prices = pageType === "pricing" ? comparePrices(previousText, nextText) : null;

  if (prices) {
    return { diff, summary: `${label} changed: ${prices}`, severity: "HIGH" };
  }
  const lines = diff.addedCount === 1 ? "line" : "lines";
  return {
    diff,
    summary: `${label} changed: ${diff.addedCount} ${lines} added, ${diff.removedCount} removed`,
    severity: pageType === "pricing" ? "MEDIUM" : "LOW",
  };
}

/** Describes prices that appeared or disappeared, or null if the set of
 *  prices on the page is the same. */
function comparePrices(previousText: string, nextText: string): string | null {
  const before = extractPrices(previousText);
  const after = extractPrices(nextText);
  const added = [...after].filter((price) => !before.has(price));
  const removed = [...before].filter((price) => !after.has(price));
  if (added.length === 0 && removed.length === 0) return null;

  const list = (prices: string[]) =>
    prices.slice(0, 4).join(", ") + (prices.length > 4 ? ` and ${prices.length - 4} more` : "");
  const parts = [
    ...(added.length ? [`added ${list(added)}`] : []),
    ...(removed.length ? [`removed ${list(removed)}`] : []),
  ];
  return `price points ${parts.join("; ")}`;
}

function extractPrices(text: string): Set<string> {
  return new Set((text.match(PRICE_PATTERN) ?? []).map((price) => price.replace(/\s/g, "")));
}
