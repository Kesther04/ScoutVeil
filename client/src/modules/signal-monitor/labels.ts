import type { WebsiteChangeItem, WebsitePageType } from "./types";

export const PAGE_LABELS: Record<WebsitePageType, string> = {
  homepage: "Homepage",
  pricing: "Pricing",
  blog: "Blog",
};

export const CHANGE_LABELS: Record<WebsiteChangeItem["kind"], string> = {
  price_changed: "Price changed",
  plan_added: "Plan added",
  plan_removed: "Plan removed",
  price_points_changed: "Prices changed",
  headline_rewritten: "Headline rewritten",
  post_published: "New post",
  content_changed: "Text edited",
};

/** The different kinds in a change, each once. */
export function listChangeLabels(changes: WebsiteChangeItem[]): string[] {
  return [...new Set(changes.map(({ kind }) => CHANGE_LABELS[kind]))];
}
