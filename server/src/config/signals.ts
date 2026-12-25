import { env } from "./env";

/** Outside services behind reviews, social posts and company news. Each one
 *  without a key is skipped, and the app says so. */
export const signalConfig = {
  trustpilot: { enabled: Boolean(env.TRUSTPILOT_API_KEY), apiKey: env.TRUSTPILOT_API_KEY },
  x: { enabled: Boolean(env.X_BEARER_TOKEN), bearerToken: env.X_BEARER_TOKEN },
};
