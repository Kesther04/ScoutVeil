/** Where a role sits in the company. Mirrors the server's list. */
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

/** The server's name for roles it couldn't place yet. */
export const UNSORTED = "Unsorted";
