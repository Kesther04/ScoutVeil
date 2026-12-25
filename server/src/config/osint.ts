import { env } from "./env";

/** Passive, public OSINT sources. */
export const osintConfig = {
  /** Between two captures read from the web archive, which blocks clients that
   *  hurry. */
  archivePauseMs: env.NODE_ENV === "test" ? 0 : 4_000,
  builtWith: {
    /** Without a key, tech stack detection should fall back to reading the
     *  page's own headers and script tags, which costs nothing. */
    enabled: Boolean(env.BUILTWITH_API_KEY),
    apiKey: env.BUILTWITH_API_KEY,
  },
};
