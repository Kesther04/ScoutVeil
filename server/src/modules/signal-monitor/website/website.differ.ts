import { createHash } from "crypto";
import type { ThreatLevel } from "@prisma/client";
import {
  diffText,
  hasMeaningfulChange,
  toDiffResult,
  type DiffLine,
  type TextDiffResult,
} from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import { findNewPosts } from "./website.blog";
import { comparisonKey } from "./website.noise";
import { extractPlans, extractPrices } from "./website.pricing";
import type { ChangeItem, PageContent } from "./website.types";

export type PageChange = {
  diff: TextDiffResult;
  items: ChangeItem[];
  summary: string;
  severity: ThreatLevel;
};

type ComparisonInput = {
  pageType: WebsitePageType;
  previous: PageContent;
  /** The page as loaded now. Pass a second load to confirm a change: only
   *  what both loads agree on counts, which rules out content that is
   *  different on every visit. */
  loads: [PageContent, ...PageContent[]];
  /** Text of older snapshots, to recognise lines that rotate back in. */
  history?: string[];
};

export function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

/** Compares a page with its previous snapshot and classifies what changed.
 *  Returns null when nothing meaningful did. */
export function detectChange(input: ComparisonInput): PageChange | null {
  const { pageType, previous, loads } = input;

  const perLoad = loads.map((load) => classify(pageType, previous, load));
  const agreed = perLoad[0]!.filter((item) =>
    perLoad.every((items) => items.some((other) => JSON.stringify(other) === JSON.stringify(item)))
  );

  if (pageType === "blog") {
    // The index reshuffles constantly, so only the new posts themselves count.
    if (agreed.length === 0) return null;
    const lines = agreed.flatMap((item): DiffLine[] =>
      item.kind === "post_published" ? [{ type: "added", text: item.title }] : []
    );
    return describe(pageType, toDiffResult(lines), agreed);
  }

  const diff = diffPage(input);
  if (!hasMeaningfulChange(diff)) return null;
  const items: ChangeItem[] = agreed.length
    ? agreed
    : [{ kind: "content_changed", added: diff.addedCount, removed: diff.removedCount }];
  return describe(pageType, diff, items);
}

function classify(
  pageType: WebsitePageType,
  previous: PageContent,
  next: PageContent
): ChangeItem[] {
  switch (pageType) {
    case "blog":
      return findNewPosts(previous.posts, next.posts)
        .slice(0, 10)
        .map((post) => ({ kind: "post_published", ...post }));
    case "pricing":
      return classifyPricing(previous, next);
    case "homepage": {
      const [from, to] = [previous.headline, next.headline];
      const isRewritten = from && to && comparisonKey(from) !== comparisonKey(to);
      return isRewritten ? [{ kind: "headline_rewritten", from, to }] : [];
    }
  }
}

function classifyPricing(previous: PageContent, next: PageContent): ChangeItem[] {
  // Snapshots without headings are read the same way on both sides, or plans
  // recognised by their heading would look newly added.
  const canUseHeadings = previous.headings.length > 0 && next.headings.length > 0;
  const plansOf = (page: PageContent) =>
    new Map(
      extractPlans(page.text, canUseHeadings ? page.headings : []).map((plan) => [
        plan.name.toLowerCase(),
        plan,
      ])
    );
  const before = plansOf(previous);
  const after = plansOf(next);
  const items: ChangeItem[] = [];

  // No plans on one side means the layout wasn't understood, not that every
  // plan is gone.
  if (before.size > 0 && after.size > 0) {
    for (const [key, { name, price }] of after) {
      const old = before.get(key);
      if (!old) items.push({ kind: "plan_added", plan: name, price });
      else if (old.price.toLowerCase() !== price.toLowerCase()) {
        items.push({ kind: "price_changed", plan: name, from: old.price, to: price });
      }
    }
    for (const [key, { name, price }] of before) {
      if (!after.has(key)) items.push({ kind: "plan_removed", plan: name, price });
    }
  }
  if (items.length > 0) return items;

  const pricesBefore = extractPrices(previous.text);
  const pricesAfter = extractPrices(next.text);
  const added = pricesAfter.filter((price) => !pricesBefore.includes(price));
  const removed = pricesBefore.filter((price) => !pricesAfter.includes(price));
  return added.length || removed.length ? [{ kind: "price_points_changed", added, removed }] : [];
}

/** The line diff, without lines that only moved, differ between two loads of
 *  the same page, or have rotated back in from an older snapshot. */
function diffPage({ previous, loads, history = [] }: ComparisonInput): TextDiffResult {
  const { lines } = diffText(previous.text, loads[0].text, comparisonKey);
  const keysOf = (text: string) => new Set(text.split("\n").map(comparisonKey));

  const beforeKeys = keysOf(previous.text);
  const nextKeys = keysOf(loads[0].text);
  const otherLoads = loads.slice(1).map((load) => keysOf(load.text));
  const olderKeys = new Set(history.flatMap((text) => [...keysOf(text)]));

  const isMoved = ({ type, text }: DiffLine) =>
    (type === "added" ? beforeKeys : nextKeys).has(comparisonKey(text));

  const isRotating = ({ type, text }: DiffLine): boolean => {
    const key = comparisonKey(text);
    if (type === "removed") return otherLoads.some((keys) => keys.has(key));
    const isBack = olderKeys.has(key) && extractPrices(text).length === 0;
    return isBack || otherLoads.some((keys) => !keys.has(key));
  };

  const result: DiffLine[] = [];
  for (let i = 0; i < lines.length;) {
    if (lines[i]!.type === "context") {
      result.push(lines[i++]!);
      continue;
    }
    const block: DiffLine[] = [];
    while (i < lines.length && lines[i]!.type !== "context") block.push(lines[i++]!);
    result.push(
      ...dropRotating(
        block.filter((line) => !isMoved(line)),
        isRotating
      )
    );
  }
  return toDiffResult(result);
}

/** One block of neighbouring removed and added lines. A rotating line took
 *  the place of another one, which is dropped with it, or it would be
 *  reported as removed. */
function dropRotating(block: DiffLine[], isRotating: (line: DiffLine) => boolean): DiffLine[] {
  const kept = block.filter((line) => !isRotating(line));
  let replaced = block.filter((line) => line.type === "added" && isRotating(line)).length;
  return kept.filter((line) => {
    if (line.type !== "removed" || replaced === 0 || extractPrices(line.text).length > 0) {
      return true;
    }
    replaced--;
    return false;
  });
}

const PAGE_LABELS: Record<WebsitePageType, string> = {
  homepage: "Homepage",
  pricing: "Pricing page",
  blog: "Blog",
};

const SEVERITY: Record<ChangeItem["kind"], ThreatLevel> = {
  price_changed: "HIGH",
  plan_added: "HIGH",
  plan_removed: "HIGH",
  price_points_changed: "MEDIUM",
  headline_rewritten: "MEDIUM",
  post_published: "LOW",
  content_changed: "LOW",
};
const RANK: ThreatLevel[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];

function describe(
  pageType: WebsitePageType,
  diff: TextDiffResult,
  items: ChangeItem[]
): PageChange {
  const severity = items
    // Any edit to a pricing page matters more than one elsewhere
    .map(({ kind }) =>
      pageType === "pricing" && SEVERITY[kind] === "LOW" ? "MEDIUM" : SEVERITY[kind]
    )
    .reduce((a, b) => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b));

  const posts = items.filter((item) => item.kind === "post_published");
  const sentences = posts.length
    ? [
        posts.length === 1
          ? `New blog post: "${posts[0]!.title}"`
          : `${posts.length} new blog posts, including "${posts[0]!.title}"`,
      ]
    : items.map((item) => describeItem(item, PAGE_LABELS[pageType]));
  const extra = sentences.length > 3 ? `; and ${sentences.length - 3} more` : "";

  return { diff, items, severity, summary: sentences.slice(0, 3).join("; ") + extra };
}

function describeItem(item: ChangeItem, label: string): string {
  switch (item.kind) {
    case "price_changed":
      return `${item.plan} price changed from ${item.from} to ${item.to}`;
    case "plan_added":
      return `New plan: ${item.plan} (${item.price})`;
    case "plan_removed":
      return `Plan removed: ${item.plan} (was ${item.price})`;
    case "price_points_changed": {
      const parts = [
        ...(item.added.length ? [`added ${listPrices(item.added)}`] : []),
        ...(item.removed.length ? [`removed ${listPrices(item.removed)}`] : []),
      ];
      return `${label} prices ${parts.join(", ")}`;
    }
    case "headline_rewritten":
      return `Headline rewritten to "${item.to}"`;
    case "post_published":
      return `New blog post: "${item.title}"`;
    case "content_changed": {
      const parts = [
        ...(item.added ? [`${countLines(item.added)} added`] : []),
        ...(item.removed
          ? [`${item.added ? item.removed : countLines(item.removed)} removed`]
          : []),
      ];
      return `${label} text changed: ${parts.join(", ")}`;
    }
  }
}

const countLines = (count: number) => `${count} ${count === 1 ? "line" : "lines"}`;

function listPrices(prices: string[]): string {
  const more = prices.length > 4 ? ` and ${prices.length - 4} more` : "";
  return prices.slice(0, 4).join(", ") + more;
}
