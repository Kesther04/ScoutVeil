import { lookup } from "dns/promises";
import { BlockList, isIP } from "net";
import { scraperConfig } from "../../config/scraper";

/** The domains we open are typed in by users, so without this check anyone
 *  could point a domain at an internal address and have our browser read a
 *  cloud metadata endpoint or a private service for them. */
const blocked = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}
/** Of IPv6, only the range handed out for the public internet is allowed. The
 *  exceptions inside it are test networks and addresses that wrap an IPv4 one,
 *  which could be private. */
const publicIPv6 = new BlockList();
publicIPv6.addSubnet("2000::", 3, "ipv6");
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
] as const) {
  blocked.addSubnet(network, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !blocked.check(address, "ipv4");
    case 6:
      return publicIPv6.check(address, "ipv6") && !blocked.check(address, "ipv6");
    default:
      return false;
  }
}

export type ResolvedAddress = { address: string; family: number };

/** Where a host is, or null unless every address it resolves to is public.
 *  Throws when there is no such host. */
export async function resolvePublicHost(hostname: string): Promise<ResolvedAddress[] | null> {
  const host = hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true });
  const isAllowed =
    scraperConfig.allowPrivateHosts || addresses.every(({ address }) => isPublicAddress(address));
  return addresses.length > 0 && isAllowed ? addresses : null;
}

export async function isPublicHost(hostname: string): Promise<boolean> {
  return (await resolvePublicHost(hostname)) !== null;
}
