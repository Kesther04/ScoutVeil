import { osintSources } from "../../../infrastructure/http/osint-sources";
import { SourceError } from "../../../infrastructure/http/public-source";
import type { Registration } from "./whois.types";

type VCardProperty = [name: string, params: unknown, type: string, value: unknown];
type RdapDomain = {
  events?: { eventAction: string; eventDate: string }[];
  status?: string[];
  entities?: { roles?: string[]; vcardArray?: [string, VCardProperty[]] }[];
};

/** Reads a domain's registration through RDAP, the successor of WHOIS. Null
 *  when its registry doesn't publish any. */
export async function lookupRegistration(domain: string): Promise<Registration | null> {
  // "app.rival.com" is registered as "rival.com"
  for (let name = domain; name.includes("."); name = name.slice(name.indexOf(".") + 1)) {
    try {
      return parseRegistration(await osintSources.rdap.getJson<RdapDomain>(`/domain/${name}`));
    } catch (error) {
      if (!(error instanceof SourceError) || error.reason !== "not_found") throw error;
    }
  }
  return null;
}

/** What privacy services and registries put where the owner's name would be. */
const HIDDEN = /redacted|privacy|private|proxy|whoisguard|not disclosed|withheld|data protected/i;

export function parseRegistration(data: RdapDomain): Registration {
  const entity = (role: string) => data.entities?.find(({ roles }) => roles?.includes(role));
  const property = (role: string, name: string) => {
    const value = entity(role)?.vcardArray?.[1]?.find(([key]) => key === name)?.[3];
    const text = Array.isArray(value) ? value[0] : value;
    return typeof text === "string" && text.trim() ? text.trim() : null;
  };
  // To the day: registries differ by hours on the same registration
  const dateOf = (action: string) => {
    const date = new Date(data.events?.find((e) => e.eventAction === action)?.eventDate ?? "");
    return Number.isNaN(date.getTime()) ? null : `${date.toISOString().slice(0, 10)}T00:00:00.000Z`;
  };
  // Not "fn", which may be a person
  const owner = property("registrant", "org");

  return {
    registrar: property("registrar", "fn") ?? property("registrar", "org"),
    registrantOrg: owner && !HIDDEN.test(owner) ? owner : null,
    registeredAt: dateOf("registration"),
    expiresAt: dateOf("expiration"),
    status: [...new Set((data.status ?? []).map((status) => status.toLowerCase()))].sort(),
  };
}
