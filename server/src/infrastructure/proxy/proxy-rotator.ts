import { scraperConfig } from "../../config/scraper";

export interface Proxy {
  /** Identifies the proxy in reportFailure, and is safe to log. */
  server: string;
  username?: string;
  password?: string;
}

/** Hands out proxies in turn and rests the ones that fail. With no proxies
 *  configured, next() returns null and requests go out directly. */
export class ProxyRotator {
  private readonly proxies: Proxy[];
  private readonly restingUntil = new Map<string, number>();
  private position = 0;

  constructor(
    urls: string[],
    private readonly cooldownMs: number
  ) {
    this.proxies = urls.map(parseProxyUrl);
  }

  get size(): number {
    return this.proxies.length;
  }

  next(now = Date.now()): Proxy | null {
    for (let i = 0; i < this.proxies.length; i++) {
      const proxy = this.proxies[(this.position + i) % this.proxies.length]!;
      if ((this.restingUntil.get(proxy.server) ?? 0) <= now) {
        this.position = (this.position + i + 1) % this.proxies.length;
        return proxy;
      }
    }
    // All resting: use the one that has rested longest rather than silently
    // exposing the server's own IP.
    return (
      [...this.proxies].sort(
        (a, b) => this.restingUntil.get(a.server)! - this.restingUntil.get(b.server)!
      )[0] ?? null
    );
  }

  reportFailure(proxy: Proxy, now = Date.now()): void {
    this.restingUntil.set(proxy.server, now + this.cooldownMs);
  }
}

function parseProxyUrl(value: string): Proxy {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // The value may hold credentials, so it's left out of the message.
    throw new Error("SCRAPER_PROXIES contains an entry that isn't a valid URL");
  }
  return {
    server: `${url.protocol}//${url.host}`,
    ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
    ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
  };
}

export const proxyRotator = new ProxyRotator(scraperConfig.proxies, scraperConfig.proxyCooldownMs);
