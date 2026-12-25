import { OSINT_SOURCES } from "../../shared/constants/osintSources";
import { PublicSource } from "./public-source";

/** The only way out to the network for modules/osint. */
export const osintSources = {
  certSpotter: new PublicSource({
    ...OSINT_SOURCES.certSpotter,
    timeoutMs: 25_000,
    attempts: 1, // Failed searches count towards the hourly limit too
  }),
  crtSh: new PublicSource({ ...OSINT_SOURCES.crtSh, timeoutMs: 45_000, maxBytes: 50 << 20 }),
};
