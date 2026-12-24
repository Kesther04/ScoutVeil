import type { ThreatLevel } from "@prisma/client";

export interface SeedCompetitor {
  name: string;
  domain: string;
  websiteChanges: {
    daysAgo: number;
    pageType: "homepage" | "pricing";
    severity: ThreatLevel;
    summary: string;
    removed: string[];
    added: string[];
  }[];
  jobs: { daysAgo: number; title: string; department: string; location: string }[];
  subdomains: { daysAgo: number; label: string }[];
  dnsChanges: { daysAgo: number; type: string; value: string }[];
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
        severity: "LOW",
        summary: "Homepage changed: 1 line added, 1 removed",
        removed: ["Simple analytics for startups"],
        added: ["Analytics for growing teams"],
      },
      {
        daysAgo: 16,
        pageType: "pricing",
        severity: "HIGH",
        summary: "Pricing page changed: price points added $79; removed $49",
        removed: ["Growth $49 / month", "Unlimited seats"],
        added: ["Growth $79 / month", "Up to 10 seats"],
      },
      {
        daysAgo: 4,
        pageType: "pricing",
        severity: "MEDIUM",
        summary: "Pricing page changed: 3 lines added, 0 removed",
        removed: [],
        added: ["Enterprise", "Custom pricing", "SSO, audit logs and a dedicated manager"],
      },
      {
        daysAgo: 2,
        pageType: "homepage",
        severity: "LOW",
        summary: "Homepage changed: 1 line added, 1 removed",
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
      { daysAgo: 6, title: "Security Compliance Lead", department: "Security", location: "Remote" },
    ],
    subdomains: [
      { daysAgo: 11, label: "sso" },
      { daysAgo: 3, label: "trust" },
    ],
    dnsChanges: [{ daysAgo: 12, type: "TXT", value: "okta-verification=seed" }],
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
        summary: "Homepage changed: 2 lines added, 0 removed",
        removed: [],
        added: ["New: Beaconly Mobile is in private beta", "Join the waitlist"],
      },
      {
        daysAgo: 9,
        pageType: "homepage",
        severity: "LOW",
        summary: "Homepage changed: 1 line added, 1 removed",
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
        summary: "Homepage changed: 1 line added, 1 removed",
        removed: ["Trusted by 400 teams"],
        added: ["Trusted by 450 teams"],
      },
    ],
    jobs: [],
    subdomains: [],
    dnsChanges: [{ daysAgo: 25, type: "MX", value: "aspmx.l.google.com" }],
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
