/** Passwords must reach the hash exactly as typed, and tokens are compared. */
const KEEP_AS_IS = /password|confirmation|token|credential/i;
const MAX_DEPTH = 8;

const LINE_BREAKS = /[\t\n\r\u2028\u2029]+/g;
/** Characters nobody types on purpose. Postgres refuses NUL. The others are
 *  invisible, or reverse the text after them, so a name could pose as another. */
const HIDDEN =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/g;

/** Every field the app accepts is a single line. */
export function sanitizeText(text: string): string {
  return text.replace(LINE_BREAKS, " ").replace(HIDDEN, "").normalize("NFC");
}

/** Cleans every string in a request body. HTML isn't escaped here: that
 *  happens where text is displayed, so names like "A&B" are stored as typed. */
export function sanitizeInput(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return sanitizeText(value);
  if (value === null || typeof value !== "object" || depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => sanitizeInput(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      KEEP_AS_IS.test(key) ? item : sanitizeInput(item, depth + 1),
    ])
  );
}
