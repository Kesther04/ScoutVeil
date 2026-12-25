import { parse, type HTMLElement } from "node-html-parser";
import { osintSources } from "../../../infrastructure/http/osint-sources";
import { SourceError } from "../../../infrastructure/http/public-source";
import { OSINT_SOURCES } from "../../../shared/constants/osintSources";
import { NOISE_SELECTORS, ROTATING_SELECTORS } from "../../../shared/constants/pageNoise";
import { normalizeText } from "../../../shared/utils/diff";
import type { PageContent } from "../../signal-monitor/website/website.types";
import type { Capture } from "./wayback.types";

/** Pages rendered entirely by scripts are saved as an empty shell. */
const MIN_TEXT_LENGTH = 200;

/** One capture a month of a page, oldest first. */
export async function listCaptures(pageUrl: string, from: Date, to: Date): Promise<Capture[]> {
  const rows = await osintSources.wayback.getJson<string[][]>("/cdx/search/cdx", {
    url: pageUrl,
    output: "json",
    fl: "timestamp,original",
    from: toTimestamp(from),
    to: toTimestamp(to),
    collapse: "timestamp:6",
    limit: "60",
  });
  return rows.slice(1).flatMap(([timestamp = "", original = ""]) => {
    const capturedAt = parseTimestamp(timestamp);
    if (!capturedAt) return [];
    return [
      {
        capturedAt,
        url: `${OSINT_SOURCES.wayback.baseUrl}/web/${timestamp}/${original}`,
      },
    ];
  });
}

/** What a capture says, or null when it can't be read and never will be. */
export async function readCapture(captureUrl: string): Promise<PageContent | null> {
  // "id_" asks for the page as it was, without the archive's toolbar
  const path = new URL(captureUrl).href
    .slice(OSINT_SOURCES.wayback.baseUrl.length)
    .replace(/^\/web\/(\d+)\//, "/web/$1id_/");
  try {
    return parseCapture(await osintSources.wayback.getText(path));
  } catch (error) {
    if (error instanceof SourceError && !error.retryable) return null;
    throw error;
  }
}

export function parseCapture(html: string): PageContent | null {
  // <h3>Pro<span>Popular</span></h3>: styling keeps those apart on screen
  const root = parse(html.replace(/(\p{Ll})((?:<[^<>]+>)+)(?=\p{Lu})/gu, "$1 $2"));
  const body = root.querySelector("body") ?? root;
  body
    .querySelectorAll(`script,style,template,svg,${NOISE_SELECTORS}`)
    .forEach((el) => el.remove());

  const headline = body.querySelector("h1");
  body.querySelectorAll(ROTATING_SELECTORS).forEach((element) => {
    const isContent = element.querySelector("h1") || /[$€£₦₹¥]\s?\d/.test(element.text);
    if (!isContent) element.remove();
  });

  const text = normalizeText(body.structuredText);
  if (text.length < MIN_TEXT_LENGTH) return null;
  return {
    text,
    headline: headline ? textOf(headline) || null : null,
    headings: body.querySelectorAll("h1, h2, h3, h4").map(textOf).filter(Boolean).slice(0, 200),
    posts: [],
  };
}

const textOf = (element: HTMLElement) => element.structuredText.replace(/\s+/g, " ").trim();

const toTimestamp = (date: Date) => date.toISOString().replace(/\D/g, "").slice(0, 14);

function parseTimestamp(value: string): Date | null {
  const parts = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (!parts) return null;
  const [, year, month, day, hour, minute, second] = parts;
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
}
