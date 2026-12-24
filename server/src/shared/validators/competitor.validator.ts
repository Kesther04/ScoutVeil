import { z } from "zod";
import { parseDomain } from "../utils/domainParser";

const name = z.string().trim().min(1, "Enter a name.").max(120);

export const createCompetitorSchema = z.object({
  domain: z
    .string()
    .trim()
    .min(1, "Enter a domain to start tracking.")
    .max(2048)
    .transform((value, ctx) => {
      const domain = parseDomain(value);
      if (!domain) {
        ctx.addIssue({
          code: "custom",
          message: "That doesn't look like a valid domain, e.g. rivalco.com",
        });
        return z.NEVER;
      }
      return domain;
    }),
  name: name.optional(),
});

export const updateCompetitorSchema = z
  .object({ name, status: z.enum(["active", "paused"]) })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });
