import { setDefaultAutoSelectFamilyAttemptTimeout } from "net";
import { setTimeout as sleep } from "timers/promises";
import { isPublicHost } from "../scraper/url-guard";

/** Node gives each address of a host 250 ms to connect before giving up on it.
 *  On a slow connection that fails every request to a far-away service. */
setDefaultAutoSelectFamilyAttemptTimeout(3_000);

export type SourceFailureReason = "not_found" | "rate_limited" | "unavailable" | "invalid";

export class SourceError extends Error {
  constructor(
    readonly source: string,
    readonly reason: SourceFailureReason,
    detail: string
  ) {
    super(`${source}: ${detail}`);
    this.name = "SourceError";
  }

  /** Whether trying again in a few minutes could help. */
  get retryable(): boolean {
    return this.reason === "rate_limited" || this.reason === "unavailable";
  }
}

type SourceOptions = {
  name: string;
  baseUrl: string;
  timeoutMs?: number;
  maxBytes?: number;
  /** Content type to ask for, where a service insists on one. */
  accept?: string;
  /** Sent with every request, but never to another host. For API keys. */
  headers?: () => Record<string, string>;
  /** Tries per request. Use 1 where every request counts against a quota. */
  attempts?: number;
  /** For lookup services that hand over to whoever holds the record. */
  followsRedirectsElsewhere?: boolean;
};

const ATTEMPTS = 2;
const MAX_REDIRECTS = 4;
export const USER_AGENT = "Mozilla/5.0 (compatible; ScoutVeil/1.0)";

/** A public service we read from. Requests can only go to its own host, so
 *  whatever ends up in a path or parameter can't send them anywhere else. */
export class PublicSource {
  constructor(private readonly options: SourceOptions) {}

  get name(): string {
    return this.options.name;
  }

  async getJson<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const text = await this.getText(path, params);
    try {
      // Postgres can't store null characters, and one post with one in it would
      // fail a whole scan
      return JSON.parse(text.replace(/(?<!\\)((?:\\\\)*)\\u0000/g, "$1")) as T;
    } catch {
      throw this.error("invalid", "the response wasn't valid JSON");
    }
  }

  async getText(path: string, params: Record<string, string> = {}): Promise<string> {
    const url = new URL(path, this.options.baseUrl);
    if (url.origin !== new URL(this.options.baseUrl).origin) {
      throw this.error("invalid", "the path leads to another host");
    }
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.request(url);
      } catch (error) {
        const failure =
          error instanceof SourceError ? error : this.error("unavailable", describe(error));
        // Coming straight back after a rate limit only makes it last longer
        if (failure.reason !== "unavailable" || attempt >= (this.options.attempts ?? ATTEMPTS))
          throw failure;
        await sleep(2_000);
      }
    }
  }

  private async request(start: URL): Promise<string> {
    const signal = AbortSignal.timeout(this.options.timeoutMs ?? 20_000);
    let url = start;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetch(url, {
        signal,
        redirect: "manual",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: this.options.accept ?? "*/*",
          ...(url.hostname === start.hostname ? this.options.headers?.() : {}),
        },
      });
      const location = response.headers.get("location");
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        url = await this.checkRedirect(new URL(location, url), start);
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        throw this.error(reasonFor(response.status), `HTTP ${response.status}`);
      }
      return this.readBody(response);
    }
    throw this.error("invalid", "too many redirects");
  }

  private async checkRedirect(target: URL, start: URL): Promise<URL> {
    if (target.hostname === start.hostname) return target;
    const isAllowed =
      this.options.followsRedirectsElsewhere &&
      target.protocol === "https:" &&
      (await isPublicHost(target.hostname));
    if (!isAllowed) throw this.error("invalid", "redirected to another host");
    return target;
  }

  /** Reads with a size limit, since fetch has none. */
  private async readBody(response: Response): Promise<string> {
    const limit = this.options.maxBytes ?? 20 * 1024 * 1024;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of response.body ?? []) {
      size += chunk.length;
      if (size > limit) throw this.error("invalid", "the response was too large");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }

  // The URL is left out of messages: it can carry an API key.
  private error(reason: SourceFailureReason, detail: string): SourceError {
    return new SourceError(this.name, reason, detail);
  }
}

function reasonFor(status: number): SourceFailureReason {
  if (status === 404 || status === 410) return "not_found";
  if (status === 429) return "rate_limited";
  return status >= 500 ? "unavailable" : "invalid";
}

function describe(error: unknown): string {
  if (!(error instanceof Error)) return "request failed";
  if (error.name === "TimeoutError") return "timed out";
  const code = (error as { cause?: { code?: string } }).cause?.code;
  return code ?? error.name;
}
