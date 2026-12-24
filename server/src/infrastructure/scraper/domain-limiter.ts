import { setTimeout as sleep } from "timers/promises";
import { scraperConfig } from "../../config/scraper";

/** Spaces out visits to one site, even when several organizations track the
 *  same competitor. Different sites never wait for each other. State is per
 *  process, so N worker processes allow N times the rate. */
export class DomainLimiter {
  private readonly nextFreeAt = new Map<string, number>();

  constructor(private readonly gapMs: number) {}

  async waitForTurn(hostname: string): Promise<void> {
    const site = hostname.replace(/^www\./, "");
    const now = Date.now();
    const turn = Math.max(now, this.nextFreeAt.get(site) ?? 0);

    // Reserved before sleeping, so concurrent callers line up behind it.
    this.nextFreeAt.set(site, turn + this.gapMs);
    this.forgetIdleSites(now);

    if (turn > now) await sleep(turn - now);
  }

  private forgetIdleSites(now: number): void {
    for (const [site, freeAt] of this.nextFreeAt) {
      if (freeAt <= now) this.nextFreeAt.delete(site);
    }
  }
}

export const domainLimiter = new DomainLimiter(scraperConfig.perDomainDelayMs);
