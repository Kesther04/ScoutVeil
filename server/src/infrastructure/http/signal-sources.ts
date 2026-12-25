import { signalConfig } from "../../config/signals";
import { PublicSource } from "./public-source";

/** APIs that reviews, social posts and company news are read from. */
export const signalSources = {
  /** The only way Trustpilot allows its reviews to be read by software. */
  trustpilot: new PublicSource({
    name: "Trustpilot",
    baseUrl: "https://datasolutions.trustpilot.com",
    headers: () => ({ apikey: signalConfig.trustpilot.apiKey ?? "" }),
  }),
  bluesky: new PublicSource({ name: "Bluesky", baseUrl: "https://public.api.bsky.app" }),
  /** Paid per post and account read. */
  x: new PublicSource({
    name: "X",
    baseUrl: "https://api.x.com",
    headers: () => ({ Authorization: `Bearer ${signalConfig.x.bearerToken ?? ""}` }),
    attempts: 1,
  }),
  /** News worldwide. Free to use with a link back, one request per 5 seconds. */
  gdelt: new PublicSource({
    name: "GDELT",
    baseUrl: "https://api.gdeltproject.org",
    timeoutMs: 40_000,
    attempts: 1,
  }),
};
