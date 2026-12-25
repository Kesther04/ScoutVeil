import { env } from "./env";

/** Passive, public OSINT sources. */
export const osintConfig = {
  builtWith: {
    /** Without a key, tech stack detection should fall back to reading the
     *  page's own headers and script tags, which costs nothing. */
    enabled: Boolean(env.BUILTWITH_API_KEY),
    apiKey: env.BUILTWITH_API_KEY,
  },
};
