import type { Signal } from "@prisma/client";

/** What a signal is about, which matters more than where it was found. */
export const THREAT_CATEGORIES = [
  "pricing",
  "messaging",
  "company",
  "hiring",
  "customers",
  "product",
  "infrastructure",
] as const;
export type ThreatCategory = (typeof THREAT_CATEGORIES)[number];

type Weighed = { category: ThreatCategory; weight: number };

/** How much one signal says about where a competitor is heading. A pricing
 *  edit is a decision someone made; a blog post is Tuesday. */
export function weighSignal({
  signalType,
  evidence,
}: Pick<Signal, "signalType" | "evidence">): Weighed {
  const facts = (evidence ?? {}) as {
    event?: string;
    pageType?: string;
    changes?: { kind: string }[];
    enterprise?: number;
  };
  const kinds = new Set((facts.changes ?? []).map(({ kind }) => kind));

  switch (signalType) {
    case "WEBSITE":
      if (facts.pageType === "pricing") {
        // Reworded, with the same plans and prices
        const isWording = kinds.size > 0 && [...kinds].every((kind) => kind === "content_changed");
        return { category: "pricing", weight: isWording ? 4 : 10 };
      }
      if (facts.pageType === "blog") return { category: "product", weight: 1.5 };
      return { category: "messaging", weight: kinds.has("headline_rewritten") ? 6 : 2 };
    case "SOCIAL":
      return { category: "messaging", weight: facts.event === "narrative_shift" ? 7 : 1 };
    case "COMPANY":
      if (facts.event === "funding") return { category: "company", weight: 9 };
      return { category: "company", weight: facts.event === "exec_change" ? 5 : 1.5 };
    case "JOB_POSTING":
      if (facts.event === "surge") return { category: "hiring", weight: 6 };
      return { category: "hiring", weight: facts.event?.startsWith("removed") ? 1 : 2 };
    case "REVIEW":
      return { category: "customers", weight: 4 };
    case "SUBDOMAIN":
      return { category: "product", weight: 3 };
    case "TECHSTACK":
      return { category: "product", weight: 2 };
    case "DNS":
    case "WHOIS":
      return { category: "infrastructure", weight: 1.5 };
    case "SSL":
      return { category: "infrastructure", weight: 1 };
    // About the time before tracking began
    case "WAYBACK":
      return { category: "pricing", weight: 0 };
  }
}
