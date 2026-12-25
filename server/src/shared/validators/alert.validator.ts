import { z } from "zod";
import { THREAT_CATEGORIES } from "../constants/signalTypes";

export const updateAlertSchema = z.object({ read: z.boolean() });

export const updateRecommendationSchema = z.object({ actioned: z.boolean() });

export const alertPreferencesSchema = z
  .object({
    email: z.boolean(),
    inApp: z.boolean(),
    weeklyDigest: z.boolean(),
    /** Kinds of changes to be alerted to. */
    categories: z.array(z.enum(THREAT_CATEGORIES)),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Nothing to update." });
