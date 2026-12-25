/** Where a role sits in the company. Mirrored by the client. */
export const DEPARTMENTS = [
  "Engineering",
  "Data & AI",
  "Product",
  "Design",
  "Security",
  "Sales",
  "Marketing",
  "Customer Success",
  "Operations",
  "Finance",
  "Legal",
  "People",
  "Other",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
