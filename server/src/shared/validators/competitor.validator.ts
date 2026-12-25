import { z } from "zod";
import { parseDomain } from "../utils/domainParser";
import { parseProfile, PROFILE_SITES, type ProfileSite } from "../utils/profiles";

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

/** An empty value says there's no such profile, so none is looked for. */
const profile = (site: ProfileSite) =>
  z
    .string()
    .trim()
    .max(500)
    .transform((value, ctx) => {
      if (!value) return null;
      const url = parseProfile(site, value);
      if (url) return url;
      ctx.addIssue({ code: "custom", message: "That isn't the address of a profile there." });
      return z.NEVER;
    });
const profiles = z
  .object(
    Object.fromEntries(PROFILE_SITES.map((site) => [site, profile(site)])) as Record<
      ProfileSite,
      ReturnType<typeof profile>
    >
  )
  .partial();

export const updateCompetitorSchema = z
  .object({ name, status: z.enum(["active", "paused"]), profiles })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });
