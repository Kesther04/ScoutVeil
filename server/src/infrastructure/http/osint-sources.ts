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
  googleDns: new PublicSource({ ...OSINT_SOURCES.googleDns, timeoutMs: 10_000 }),
  cloudflareDns: new PublicSource({
    ...OSINT_SOURCES.cloudflareDns,
    timeoutMs: 10_000,
    accept: "application/dns-json",
  }),
  rdap: new PublicSource({ ...OSINT_SOURCES.rdap, followsRedirectsElsewhere: true }),
  wayback: new PublicSource({ ...OSINT_SOURCES.wayback, timeoutMs: 45_000 }),
  builtWith: new PublicSource({ ...OSINT_SOURCES.builtWith, attempts: 1 }), // Paid per request
};
