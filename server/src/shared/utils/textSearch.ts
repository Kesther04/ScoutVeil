/** Splits what someone typed into words, ready for a Prisma `contains`. Every
 *  word should match somewhere, so "rivalco pricing" finds Rivalco's pricing.
 *  Prisma passes `%` and `_` on as wildcards, so they're escaped here. */
export function searchWords(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.replace(/[\\%_]/g, "\\$&"));
}

/** Longest search accepted. */
export const MAX_SEARCH_LENGTH = 100;
