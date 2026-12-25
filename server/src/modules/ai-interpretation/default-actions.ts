import type { Signal } from "@prisma/client";
import { weighSignal, type ThreatCategory } from "../../shared/constants/signalTypes";

export type SuggestedAction = { title: string; detail: string };

/** What's usually worth doing about each kind of change, for when no language
 *  model can say something more specific. */
const DEFAULT_ACTIONS: Record<ThreatCategory, SuggestedAction> = {
  pricing: {
    title: "Compare your pricing page with theirs",
    detail:
      "Check how your plans hold up next to the change, and brief whoever talks to prospects.",
  },
  messaging: {
    title: "Check your own positioning against theirs",
    detail: "Read their new wording next to your homepage and decide where you want to differ.",
  },
  company: {
    title: "Prepare an answer to their news",
    detail: "Customers and prospects may bring it up, so agree on what you'll say.",
  },
  customers: {
    title: "Read their recent reviews",
    detail: "See what customers complain about or praise, and whether you have an answer to it.",
  },
  hiring: {
    title: "Look at what the new roles are for",
    detail: "Job descriptions often name the product or market a team is being built for.",
  },
  product: {
    title: "Find out what they're building",
    detail: "Look at what changed and check it against your own plans for the next months.",
  },
  infrastructure: {
    title: "See what the change belongs to",
    detail: "Compare it with their other recent changes before you read anything into it.",
  },
};

export const defaultActionFor = (signal: Signal): SuggestedAction =>
  DEFAULT_ACTIONS[weighSignal(signal).category];
