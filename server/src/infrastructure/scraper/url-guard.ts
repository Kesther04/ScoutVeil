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
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(network, prefix, "ipv6");
}

export function isPublicAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 0) return false;
  // BlockList matches IPv4-mapped IPv6 (::ffff:10.0.0.1) against IPv4 rules.
  return !blocked.check(address, version === 6 ? "ipv6" : "ipv4");
}

/** True only when every address the host resolves to is public. */
export async function isPublicHost(hostname: string): Promise<boolean> {
  if (scraperConfig.allowPrivateHosts) return true;

  const host = hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return isPublicAddress(host);
  const addresses = await lookup(host, { all: true });
  return addresses.length > 0 && addresses.every(({ address }) => isPublicAddress(address));
}
