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
};
