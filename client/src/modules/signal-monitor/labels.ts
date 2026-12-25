import type { SignalType, WebsiteChangeItem, WebsitePageType } from "./types";

export const PAGE_LABELS: Record<WebsitePageType, string> = {
  homepage: "Homepage",
  pricing: "Pricing",
  blog: "Blog",
};

export const SIGNAL_LABELS: Record<SignalType, string> = {
  website: "Website",
  job_posting: "Hiring",
  review: "Reviews",
  social: "Social",
  company: "Company",
  subdomain: "Subdomains",
  ssl: "Certificates",
  dns: "DNS",
  whois: "Domain registration",
  wayback: "Web archive",
  techstack: "Tech stack",
};

/** "Pricing" says more than "Website", so a page wins when there is one. */
export function describeSignalType(type: SignalType, pageType?: WebsitePageType | null): string {
  return pageType ? PAGE_LABELS[pageType] : SIGNAL_LABELS[type];
}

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
