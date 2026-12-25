import assert from "node:assert/strict";
import { test } from "node:test";
import { extractPosts, findNewPosts } from "../src/modules/signal-monitor/website/website.blog";
import { detectChange } from "../src/modules/signal-monitor/website/website.differ";
import { comparisonKey } from "../src/modules/signal-monitor/website/website.noise";
import { extractPlans } from "../src/modules/signal-monitor/website/website.pricing";
import type { PageContent } from "../src/modules/signal-monitor/website/website.types";
import { fakePage } from "./helpers";

const page = (text: string, fields: Partial<PageContent> = {}): PageContent => ({
  text,
  headline: null,
  headings: [],
  posts: [],
  ...fields,
});

test("text that changes by itself compares as equal", () => {
  const pairs = [
    ["Updated 3 minutes ago", "Updated 2 hours ago"],
    ["Published Jan 5, 2026", "Published 12 February 2026"],
    ["© 2025 Rival", "© 2026 Rival"],
    ["Copyright 2019-2025 Rival", "Copyright 2019-2026 Rival"],
    ["Status at 10:42:11 UTC", "Status at 9:03 pm"],
    ["Sale ends in 2d 4h 13m", "Sale ends in 1d 22h 5m"],
  ];
  for (const [a, b] of pairs) assert.equal(comparisonKey(a!), comparisonKey(b!), `${a} / ${b}`);
  for (const noise of ["We use cookies to improve your experience", "Sponsored", "Jan 5, 2026"]) {
    assert.equal(comparisonKey(noise), null, noise);
  }
});

test("facts that look like noise are kept", () => {
  const pairs = [
    ["Free for 14 days", "Free for 30 days"],
    ["$49 / month", "$59 / month"],
    ["Trusted by 400 teams", "Trusted by 900 teams"],
    ["24/7 support", "24/5 support"],
    ["Version 1.2", "Version 1.3"],
    ["Cookieless tracking", "Private tracking"],
  ];
  for (const [a, b] of pairs) assert.notEqual(comparisonKey(a!), comparisonKey(b!), `${a} / ${b}`);
});

const PRICING = `Pricing
Starter
For small teams
$19
/ month
Orbit
Everything in Starter
$49 / month
$39 billed yearly
Enterprise
Custom
Contact sales`;
const HEADINGS = ["Pricing", "Starter", "Orbit", "Enterprise", "Frequently asked questions"];

test("plans are read from headings and common names", () => {
  assert.deepEqual(extractPlans(PRICING, HEADINGS), [
    { name: "Starter", price: "$19" },
    { name: "Orbit", price: "$49" },
    { name: "Enterprise", price: "Custom" },
  ]);
  assert.deepEqual(
    extractPlans(PRICING, []).map((plan) => plan.name),
    ["Starter", "Enterprise"],
    "without headings, only well-known names count"
  );
  assert.deepEqual(extractPlans("Free\nFree forever\nPro Plan\n€12", []), [
    { name: "Free", price: "Free forever" },
    { name: "Pro", price: "€12" },
  ]);
});

test("a plan with its size in the name keeps its own price", () => {
  assert.deepEqual(
    extractPlans("Personal 1K $14/mo\nPersonal 5K $30/mo", []).map((p) => p.price),
    ["$14", "$30"]
  );
});

const comparePricing = (next: string, headings = HEADINGS) =>
  detectChange({
    pageType: "pricing",
    previous: page(PRICING, { headings: HEADINGS }),
    loads: [page(next, { headings })],
  });

test("pricing changes are classified", () => {
  const price = comparePricing(PRICING.replace("$49", "$59"));
  assert.deepEqual(price?.items, [
    { kind: "price_changed", plan: "Orbit", from: "$49", to: "$59" },
  ]);
  assert.equal(price?.severity, "HIGH");
  assert.equal(price?.summary, "Orbit price changed from $49 to $59");

  const added = comparePricing(PRICING.replace("Enterprise", "Scale\n$199\nEnterprise"));
  assert.deepEqual(added?.items, [{ kind: "plan_added", plan: "Scale", price: "$199" }]);

  const removed = comparePricing(PRICING.replace("Starter\nFor small teams\n$19\n/ month\n", ""));
  assert.deepEqual(removed?.items, [{ kind: "plan_removed", plan: "Starter", price: "$19" }]);

  const yearly = comparePricing(PRICING.replace("$39", "$35"));
  assert.equal(yearly?.summary, "Pricing page prices added $35, removed $39");
  assert.equal(yearly?.severity, "MEDIUM");

  const inline = detectChange({
    pageType: "pricing",
    previous: page("Pro $29 / month"),
    loads: [page("Pro $39 / month")],
  });
  assert.equal(inline?.summary, "Pro price changed from $29 to $39");
  assert.equal(comparePricing(`${PRICING}\nSSO`)?.severity, "MEDIUM");
});

test("a layout that can't be read isn't reported as every plan being removed", () => {
  const change = comparePricing("Pricing\nWe are redesigning this page", []);
  assert.ok(change?.items.every((item) => item.kind !== "plan_removed"));
});

test("a rewritten headline is told apart from other text", () => {
  const home = (headline: string, extra = "") =>
    page(`${headline}\nBuilt for founders${extra}`, { headline, headings: [headline] });
  const change = detectChange({
    pageType: "homepage",
    previous: home("Analytics for startups"),
    loads: [home("The platform enterprises trust")],
  });
  assert.deepEqual(change?.items, [
    {
      kind: "headline_rewritten",
      from: "Analytics for startups",
      to: "The platform enterprises trust",
    },
  ]);
  const text = detectChange({
    pageType: "homepage",
    previous: home("Same"),
    loads: [home("Same", "\nNow with SSO")],
  });
  assert.deepEqual(text?.items, [{ kind: "content_changed", added: 1, removed: 0 }]);
});

test("a summary doesn't mention that nothing was removed", () => {
  const summarize = (before: string, after: string) =>
    detectChange({ pageType: "homepage", previous: page(before), loads: [page(after)] })?.summary;
  assert.equal(summarize("Hi there", "Hi there\nNew text"), "Homepage text changed: 1 line added");
  assert.equal(
    summarize("Hi there\nOne thing\nTwo things", "Hi there"),
    "Homepage text changed: 2 lines removed"
  );
});

test("only what two loads agree on counts", () => {
  const compare = (previous: string, first: string, second: string) =>
    detectChange({
      pageType: "homepage",
      previous: page(previous),
      loads: [page(first), page(second)],
    });
  assert.equal(compare("Hi\nQuote A\nEnd", "Hi\nQuote B\nEnd", "Hi\nQuote C\nEnd"), null);
  assert.equal(compare("Hi\nQuote A\nEnd", "Hi\nQuote B\nEnd", "Hi\nQuote A\nEnd"), null);

  const real = compare(
    "Hi\nQuote A\nOld line\nEnd",
    "Hi\nQuote B\nNew line\nEnd",
    "Hi\nQuote C\nNew line\nEnd"
  );
  assert.deepEqual(
    real?.diff.lines.filter((line) => line.type === "added").map((line) => line.text),
    ["New line"]
  );
});

test("reordered lines and lines rotating back in are ignored, returning prices aren't", () => {
  const compare = (previous: string, next: string, history: string[] = []) =>
    detectChange({
      pageType: "homepage",
      previous: page(previous),
      loads: [page(next)],
      history,
    });
  assert.equal(compare("One\nTwo\nThree", "Three\nOne\nTwo"), null);
  assert.equal(compare("Hi\nQuote A", "Hi\nQuote B", ["Hi\nQuote B"]), null);
  assert.ok(compare("Hi\n$39 a month", "Hi\n$49 a month", ["Hi\n$49 a month"]));
});

test("blog posts are found among other links", () => {
  const blog = fakePage("https://rival.example/blog", {
    headings: ["How we cut costs"],
    links: [
      { text: "Pricing", url: "https://rival.example/pricing" },
      {
        text: "Product\nHow we cut costs\nJan 5\nRead more",
        url: "https://rival.example/blog/costs?ref=x",
      },
      { text: "Read more", url: "https://rival.example/blog/costs" },
      { text: "All product posts", url: "https://rival.example/blog/category/product" },
      { text: "Our Series B", url: "https://rival.example/blog/series-b/" },
    ],
  });
  assert.deepEqual(extractPosts(blog), [
    { url: "https://rival.example/blog/costs", title: "How we cut costs" },
    { url: "https://rival.example/blog/series-b", title: "Our Series B" },
  ]);
});

test("bylines, menus and categories aren't mistaken for posts", () => {
  const titles = ["How we built our editor", "Pricing pages that work", "Notes on hiring slowly"];
  const links = [
    { text: "See everything we build", url: "https://rival.example/blog/platform" },
    ...titles.map((title, i) => ({
      text: `By Ada Lovelace\n${title}`,
      url: `https://rival.example/blog/post-${i}`,
    })),
    { text: "Company news", url: "https://rival.example/blog/company" },
  ];
  const blog = fakePage("https://rival.example/blog", { headings: titles, links });
  assert.deepEqual(
    extractPosts(blog).map((post) => post.title),
    titles
  );
});

test("new posts are reported, older ones moving onto the page aren't", () => {
  const post = (id: number) => ({ url: `https://r.example/blog/${id}`, title: `Post ${id}` });
  assert.deepEqual(findNewPosts([post(3), post(2)], [post(4), post(3), post(2)]), [post(4)]);
  assert.deepEqual(findNewPosts([post(3), post(2)], [post(3), post(2), post(1)]), []);
  assert.deepEqual(findNewPosts([], [post(1)]), []);
  const moved = { ...post(3), url: "https://r.example/articles/3" };
  assert.deepEqual(findNewPosts([post(3)], [moved]), [], "same title at a new address");
});
