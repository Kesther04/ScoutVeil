const PLATFORMS = [
  "Windows NT 10.0; Win64; x64",
  "Macintosh; Intel Mac OS X 10_15_7",
  "X11; Linux x86_64",
] as const;

/** A desktop Chrome User-Agent on a random platform. The version comes from
 *  the browser actually running, because a stale or mismatched version (or
 *  claiming to be Firefox from Chromium) is what bot checks look for. */
export function getRandomUserAgent(browserVersion: string): string {
  const major = browserVersion.split(".")[0];
  const platform = PLATFORMS[Math.floor(Math.random() * PLATFORMS.length)] ?? PLATFORMS[0];
  return `Mozilla/5.0 (${platform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`;
}
