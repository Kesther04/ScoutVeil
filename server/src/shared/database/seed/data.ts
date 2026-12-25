import type { ThreatLevel } from "@prisma/client";
import type {
  ChangeItem,
  PricingPlan,
} from "../../../modules/signal-monitor/website/website.types";
import type { Profiles } from "../../utils/profiles";

export interface SeedCompetitor {
  name: string;
  domain: string;
  websiteChanges: {
    daysAgo: number;
    pageType: "homepage" | "pricing";
    severity: ThreatLevel;
    summary: string;
    changes: ChangeItem[];
    plansBefore?: PricingPlan[];
    plansAfter?: PricingPlan[];
    removed: string[];
    added: string[];
  }[];
  jobs: {
    daysAgo: number;
    closedDaysAgo?: number;
    title: string;
    department: string;
    location: string;
  }[];
  subdomains: { daysAgo: number; label: string }[];
  dnsChanges: { daysAgo: number; type: string; value: string; summary: string }[];
  certificates: { issuedDaysAgo: number; validDays: number; names: string[]; issuer: string }[];
  /** Newest first. */
  registrations: { daysAgo: number; registrar: string; expiresInDays: number }[];
  tools: { daysAgo: number; removedDaysAgo?: number; name: string; category: string }[];
  /** Pricing page captures from before tracking began, oldest first. */
  archive: { daysAgo: number; plans: PricingPlan[]; changeSummary?: string }[];
  profiles: Profiles;
  reviews: { daysAgo: number; source: string; rating: number; title: string; content: string }[];
  posts: { daysAgo: number; platform: "x" | "bluesky"; content: string; likes: number }[];
  narrativeShifts: {
    daysAgo: number;
    theme: string;
    before: number;
    after: number;
    explanation: string;
    examples: string[];
  }[];
  news: {
    daysAgo: number;
    type: "funding" | "exec_change" | "press";
    source: "newsroom" | "gdelt";
    publisher?: string;
    title: string;
  }[];
  reviewShifts: { daysAgo: number; event: "drop" | "rise"; summary: string; themes: string[] }[];
  threatScores: {
    daysAgo: number;
    score: number;
    level: ThreatLevel;
    category: string;
    reasoning: string;
  }[];
}

/** Each competitor tells a different story, so digests and scoring have
 *  something to tell apart: one moving upmarket fast, one steadily adding a
 *  product line, one nearly silent. Domains use the reserved .example TLD. */
export const SEED_COMPETITORS: SeedCompetitor[] = [
  {
    name: "Rivalco",
    domain: "rivalco.example",
    websiteChanges: [
      {
        daysAgo: 48,
        pageType: "homepage",
        severity: "MEDIUM",
        summary: 'Headline rewritten to "Analytics for growing teams"',
        changes: [
          {
            kind: "headline_rewritten",
            from: "Simple analytics for startups",
            to: "Analytics for growing teams",
          },
        ],
        removed: ["Simple analytics for startups"],
        added: ["Analytics for growing teams"],
      },
      {
        daysAgo: 16,
        pageType: "pricing",
        severity: "HIGH",
        summary: "Growth price changed from $49 to $79",
        changes: [{ kind: "price_changed", plan: "Growth", from: "$49", to: "$79" }],
        plansBefore: [{ name: "Growth", price: "$49" }],
        plansAfter: [{ name: "Growth", price: "$79" }],
        removed: ["Growth $49 / month", "Unlimited seats"],
        added: ["Growth $79 / month", "Up to 10 seats"],
      },
      {
        daysAgo: 4,
        pageType: "pricing",
        severity: "HIGH",
        summary: "New plan: Enterprise (Custom pricing)",
        changes: [{ kind: "plan_added", plan: "Enterprise", price: "Custom pricing" }],
        plansBefore: [{ name: "Growth", price: "$79" }],
        plansAfter: [
          { name: "Growth", price: "$79" },
          { name: "Enterprise", price: "Custom pricing" },
        ],
        removed: [],
        added: ["Enterprise", "Custom pricing", "SSO, audit logs and a dedicated manager"],
      },
      {
        daysAgo: 2,
        pageType: "homepage",
        severity: "MEDIUM",
        summary: 'Headline rewritten to "The analytics platform enterprises trust"',
        changes: [
          {
            kind: "headline_rewritten",
            from: "Analytics for growing teams",
            to: "The analytics platform enterprises trust",
          },
        ],
        removed: ["Analytics for growing teams"],
        added: ["The analytics platform enterprises trust"],
      },
    ],
    jobs: [
      {
        daysAgo: 20,
        title: "Enterprise Account Executive",
        department: "Sales",
        location: "New York",
      },
      { daysAgo: 13, title: "Solutions Engineer", department: "Sales", location: "London" },
      {
        daysAgo: 7,
        title: "Strategic Account Manager",
        department: "Sales",
        location: "New York",
      },
      { daysAgo: 55, title: "Backend Engineer", department: "Engineering", location: "Remote" },
      {
        daysAgo: 50,
        closedDaysAgo: 18,
        title: "Growth Marketer",
        department: "Marketing",
        location: "Remote",
      },
      { daysAgo: 6, title: "Security Compliance Lead", department: "Security", location: "Remote" },
    ],
    subdomains: [
      { daysAgo: 11, label: "sso" },
      { daysAgo: 3, label: "trust" },
    ],
    dnsChanges: [
      {
        daysAgo: 12,
        type: "TXT",
        value: "okta-verification=seed",
        summary: "Domain verified with Okta",
      },
    ],
    certificates: [
      {
        issuedDaysAgo: 160,
        validDays: 90,
        names: ["*.{domain}", "{domain}"],
        issuer: "Let's Encrypt",
      },
      {
        issuedDaysAgo: 75,
        validDays: 90,
        names: ["*.{domain}", "{domain}"],
        issuer: "Let's Encrypt",
      },
      { issuedDaysAgo: 11, validDays: 90, names: ["sso.{domain}"], issuer: "Let's Encrypt" },
      { issuedDaysAgo: 3, validDays: 365, names: ["trust.{domain}"], issuer: "DigiCert" },
    ],
    registrations: [
      { daysAgo: 21, registrar: "MarkMonitor Inc.", expiresInDays: 700 },
      { daysAgo: 60, registrar: "Namecheap, Inc.", expiresInDays: 90 },
    ],
    tools: [
      { daysAgo: 60, name: "Google Analytics", category: "Analytics" },
      { daysAgo: 60, removedDaysAgo: 14, name: "Intercom", category: "Support chat" },
      { daysAgo: 14, name: "Salesforce", category: "Sales" },
      { daysAgo: 60, name: "Stripe", category: "Payments" },
    ],
    archive: [
      { daysAgo: 250, plans: [{ name: "Growth", price: "$29" }] },
      { daysAgo: 220, plans: [{ name: "Growth", price: "$29" }] },
      {
        daysAgo: 130,
        plans: [{ name: "Growth", price: "$49" }],
        changeSummary: "Growth price changed from $29 to $49",
      },
    ],
    profiles: {
      g2: "https://www.g2.com/products/rivalco-example/reviews",
      capterra: "https://www.capterra.com/p/100001/rivalco-example/reviews/",
      linkedin: "https://www.linkedin.com/company/rivalco-example",
      x: "https://x.com/rivalco_example",
      bluesky: "https://bsky.app/profile/rivalco.example",
    },
    reviews: [
      {
        daysAgo: 3,
        source: "g2",
        rating: 2,
        title: "Priced out",
        content:
          "The new pricing is far too expensive for a small team. We are looking at alternatives.",
      },
      {
        daysAgo: 6,
        source: "capterra",
        rating: 2.5,
        title: "Not for small teams any more",
        content:
          "Dashboards are still great. But the price went up a lot and the seat limit is frustrating.",
      },
      {
        daysAgo: 9,
        source: "g2",
        rating: 3,
        title: "Support got slower",
        content:
          "Good reporting. However, support is slow to answer and the new price is hard to justify.",
      },
      {
        daysAgo: 13,
        source: "g2",
        rating: 1.5,
        title: "Bad surprise on our invoice",
        content:
          "Billing was confusing and we were charged for seats we never used. Terrible support when we asked.",
      },
      {
        daysAgo: 24,
        source: "capterra",
        rating: 4,
        title: "Solid product",
        content: "Easy to use and the dashboards are excellent.",
      },
      {
        daysAgo: 35,
        source: "g2",
        rating: 4.5,
        title: "Great for startups",
        content: "Easy to use, and the price is affordable for what you get.",
      },
      {
        daysAgo: 42,
        source: "g2",
        rating: 5,
        title: "Love it",
        content: "Setup was easy and support is very helpful.",
      },
      {
        daysAgo: 51,
        source: "capterra",
        rating: 4,
        title: "Good value",
        content: "Affordable price and good dashboards. Integrations are limited.",
      },
      {
        daysAgo: 60,
        source: "g2",
        rating: 4.5,
        title: "Simple analytics that work",
        content: "The interface is intuitive and reports are fast.",
      },
      {
        daysAgo: 71,
        source: "g2",
        rating: 4,
        title: "Happy so far",
        content: "Great support. Integrations are limited, we are missing a Salesforce connector.",
      },
      {
        daysAgo: 85,
        source: "capterra",
        rating: 4.5,
        title: "Recommended",
        content: "Easy to use for the whole team.",
      },
      {
        daysAgo: 104,
        source: "g2",
        rating: 4.5,
        title: "Fast and simple",
        content: "Fast dashboards and an intuitive interface.",
      },
    ],
    reviewShifts: [
      {
        daysAgo: 6,
        event: "drop",
        summary:
          "Reviews turned worse: 89% positive to 39%, with complaints about pricing and support",
        themes: ["Pricing", "Support"],
      },
    ],
    posts: [
      {
        daysAgo: 1,
        platform: "bluesky",
        content:
          "Enterprise is here. SSO, audit logs and a dedicated manager for every large team.",
        likes: 48,
      },
      {
        daysAgo: 5,
        platform: "bluesky",
        content:
          "How a global bank rolled out Rivalco to 4,000 people, with security reviewing every step.",
        likes: 31,
      },
      {
        daysAgo: 10,
        platform: "bluesky",
        content: "What enterprise buyers ask us most: compliance, access control and support.",
        likes: 22,
      },
      {
        daysAgo: 40,
        platform: "bluesky",
        content: "Five dashboards every startup founder should have on day one.",
        likes: 19,
      },
      {
        daysAgo: 52,
        platform: "bluesky",
        content: "Small team, big numbers: meet three founders who run on Rivalco.",
        likes: 25,
      },
    ],
    narrativeShifts: [
      {
        daysAgo: 2,
        theme: "enterprise",
        before: 0,
        after: 0.83,
        explanation:
          "Recent posts and the homepage speak to large organizations, where earlier ones spoke to startup founders.",
        examples: [
          "The analytics platform enterprises trust",
          "Enterprise is here. SSO, audit logs and a dedicated manager for every large team.",
        ],
      },
    ],
    news: [
      {
        daysAgo: 7,
        type: "funding",
        source: "newsroom",
        title: "Rivalco raises $40M Series B to bring analytics to the enterprise",
      },
      {
        daysAgo: 6,
        type: "press",
        source: "gdelt",
        publisher: "technews.example",
        title: "Rivalco's bet on enterprise analytics, explained",
      },
      {
        daysAgo: 14,
        type: "exec_change",
        source: "newsroom",
        title: "Rivalco appoints Dana Reyes as Chief Revenue Officer",
      },
      {
        daysAgo: 21,
        type: "press",
        source: "gdelt",
        publisher: "saasdaily.example",
        title: "Why Rivalco customers are talking about the new pricing",
      },
      {
        daysAgo: 25,
        type: "press",
        source: "gdelt",
        publisher: "datawire.example",
        title: "Rivalco and four other analytics tools compared",
      },
    ],
    threatScores: [
      {
        daysAgo: 28,
        score: 34,
        level: "LOW",
        category: "messaging",
        reasoning: "One small homepage edit in the past month.",
      },
      {
        daysAgo: 1,
        score: 81,
        level: "HIGH",
        category: "pricing",
        reasoning:
          "Raised prices, launched an enterprise tier and is hiring enterprise sales, all within three weeks.",
      },
    ],
  },
  {
    name: "Beaconly",
    domain: "beaconly.example",
    websiteChanges: [
      {
        daysAgo: 30,
        pageType: "homepage",
        severity: "LOW",
        summary: "Homepage text changed: 2 lines added, 0 removed",
        changes: [{ kind: "content_changed", added: 2, removed: 0 }],
        removed: [],
        added: ["New: Beaconly Mobile is in private beta", "Join the waitlist"],
      },
      {
        daysAgo: 9,
        pageType: "homepage",
        severity: "LOW",
        summary: "Homepage text changed: 1 line added, 1 removed",
        changes: [{ kind: "content_changed", added: 1, removed: 1 }],
        removed: ["Join the waitlist"],
        added: ["Download Beaconly Mobile for iOS"],
      },
    ],
    jobs: [
      { daysAgo: 52, title: "iOS Engineer", department: "Engineering", location: "Berlin" },
      { daysAgo: 40, title: "Android Engineer", department: "Engineering", location: "Berlin" },
      { daysAgo: 8, title: "Mobile Growth Manager", department: "Marketing", location: "Remote" },
    ],
    subdomains: [{ daysAgo: 45, label: "mobile-api" }],
    dnsChanges: [],
    certificates: [
      {
        issuedDaysAgo: 80,
        validDays: 90,
        names: ["{domain}", "www.{domain}"],
        issuer: "Google Trust Services",
      },
      {
        issuedDaysAgo: 45,
        validDays: 90,
        names: ["mobile-api.{domain}"],
        issuer: "Google Trust Services",
      },
    ],
    registrations: [{ daysAgo: 60, registrar: "GoDaddy.com, LLC", expiresInDays: 240 }],
    tools: [
      { daysAgo: 60, name: "Segment", category: "Analytics" },
      { daysAgo: 9, name: "Branch", category: "Mobile" },
    ],
    archive: [],
    profiles: {
      g2: "https://www.g2.com/products/beaconly-example/reviews",
      bluesky: "https://bsky.app/profile/beaconly.example",
    },
    reviews: [
      {
        daysAgo: 4,
        source: "g2",
        rating: 4.5,
        title: "The app changes everything",
        content: "The new mobile app is great and easy to use.",
      },
      {
        daysAgo: 12,
        source: "g2",
        rating: 4,
        title: "Finally on iOS",
        content: "Good features on the go. Sync is slow at times.",
      },
      {
        daysAgo: 33,
        source: "g2",
        rating: 3.5,
        title: "Decent",
        content: "Helpful support, but some features are missing.",
      },
      {
        daysAgo: 58,
        source: "g2",
        rating: 3,
        title: "Needs a mobile app",
        content: "Reliable product, but it is missing a mobile app.",
      },
    ],
    reviewShifts: [],
    posts: [
      {
        daysAgo: 8,
        platform: "bluesky",
        content: "Beaconly Mobile is out on iOS today. Your numbers, in your pocket.",
        likes: 87,
      },
      {
        daysAgo: 29,
        platform: "bluesky",
        content: "Our private beta is full! Thank you to everyone testing the mobile app.",
        likes: 40,
      },
    ],
    narrativeShifts: [],
    news: [
      {
        daysAgo: 9,
        type: "press",
        source: "gdelt",
        publisher: "appnews.example",
        title: "Beaconly launches its first iOS app",
      },
    ],
    threatScores: [
      {
        daysAgo: 1,
        score: 52,
        level: "MEDIUM",
        category: "product",
        reasoning: "Months of mobile hiring have turned into a public iOS launch.",
      },
    ],
  },
  {
    name: "Quietstack",
    domain: "quietstack.example",
    websiteChanges: [
      {
        daysAgo: 37,
        pageType: "homepage",
        severity: "LOW",
        summary: "Homepage text changed: 1 line added, 1 removed",
        changes: [{ kind: "content_changed", added: 1, removed: 1 }],
        removed: ["Trusted by 400 teams"],
        added: ["Trusted by 450 teams"],
      },
    ],
    jobs: [],
    subdomains: [],
    dnsChanges: [
      {
        daysAgo: 25,
        type: "MX",
        value: "aspmx.l.google.com",
        summary: "Email set up with Google Workspace",
      },
    ],
    certificates: [],
    registrations: [],
    tools: [],
    archive: [],
    profiles: {},
    reviews: [],
    reviewShifts: [],
    posts: [],
    narrativeShifts: [],
    news: [],
    threatScores: [
      {
        daysAgo: 1,
        score: 12,
        level: "LOW",
        category: "messaging",
        reasoning: "Almost no visible activity in the past month.",
      },
    ],
  },
];
