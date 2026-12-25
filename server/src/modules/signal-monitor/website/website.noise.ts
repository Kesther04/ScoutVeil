/** Text that changes by itself. Replaced with a placeholder before comparing,
 *  so "Updated 3 minutes ago" and "Updated 2 hours ago" count as the same. */
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const VOLATILE = [
  /\b(?:\d+|an?)\s*(?:s|m|h|d|seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|months?|years?)\s+ago\b/gi,
  /\b(?:just now|yesterday)\b/gi,
  /\b\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z?)?\b/g,
  /\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/g,
  new RegExp(`\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?\\b`, "gi"),
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH}(?:,?\\s+\\d{4})?\\b`, "gi"),
  /\b\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\b\.?)?(?:\s*(?:UTC|GMT|[ECMP][SD]?T)\b)?/gi,
  /\b(?:\d+\s*[dhms]\s*:?\s*){2,}(?=\s|$)/gi, // countdowns: 2d 4h 13m
  /(?:©|\(c\)|\bcopyright\b)\s*(?:©\s*)?\d{4}(?:\s*[-–]\s*\d{4})?/gi,
];
const PLACEHOLDER = "\u0000";

const COOKIE_LINE =
  /\bcookies?\b.*\b(?:accept|consent|agree|preferences|settings|experience|analy[sz]e|policy)\b|\b(?:accept|reject|decline|manage|allow)\b.*\bcookies?\b/i;

const AD_LINE = /^(?:ads?|advertisement|sponsored)$/i;

/** What a line is compared by, or null for a line that is only noise. */
export function comparisonKey(line: string): string | null {
  if (AD_LINE.test(line) || (line.length < 300 && COOKIE_LINE.test(line))) return null;
  const masked = VOLATILE.reduce((text, pattern) => text.replace(pattern, PLACEHOLDER), line);
  // Nothing left but a date or a time
  if (masked !== line && !/[\p{L}\p{N}]/u.test(masked)) return null;
  return masked.replace(/\s+/g, " ").trim().toLowerCase();
}
