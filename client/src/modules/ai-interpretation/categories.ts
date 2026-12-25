import type { ThreatCategory } from "./types";

export const CATEGORY_LABELS: Record<ThreatCategory, string> = {
  pricing: "Pricing",
  messaging: "Messaging",
  company: "Company news",
  hiring: "Hiring",
  customers: "Customer sentiment",
  product: "Product activity",
  infrastructure: "Infrastructure",
};
