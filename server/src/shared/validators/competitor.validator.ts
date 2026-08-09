// import { z } from "zod";

// export const competitorSchema = z.object({
//   name: z.string().min(2, "Name must be at least 2 characters long"),
//   domain: z
//     .string()
//     .min(3, "Domain is required")
//     .regex(
//       /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/,
//       "Must be a valid domain (e.g. competitor.com)"
//     ),
// });

// src/shared/validators/competitor.validator.ts
import { z } from "zod";

const domainPattern =
  /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;

export const createCompetitorSchema = z.object({
  domain: z
    .string()
    .trim()
    .min(1, "Enter a domain to start tracking.")
    .transform((value) =>
      value
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/^www\./, "")
        .replace(/\/+$/, "")
    )
    .refine((value) => domainPattern.test(value), {
      message: "That doesn't look like a valid domain, e.g. rivalco.com",
    }),
  name: z.string().trim().min(1).max(120).optional(),
});

export type CreateCompetitorSchema = z.infer<typeof createCompetitorSchema>;
