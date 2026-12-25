// src/shared/utils/formatDate.ts

/** "Jul 2, 2026" style absolute date. */
export function formatDate(input?: string | Date | null): string {
  // 1. Guard against null, undefined, or empty strings at runtime
  if (!input) return "N/A"; // Or return "" if you prefer blank

  const date = typeof input === "string" ? new Date(input) : input;

  // 2. Guard against invalid date strings (e.g. "not-a-date")
  if (isNaN(date.getTime())) return "Invalid Date";

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** "3h ago" / "2d ago" style relative date, falling back to the absolute
 *  date once it's more than a week old — recent changes matter more than
 *  exact timestamps, older ones need a fixed anchor. */
export function formatRelativeDate(input: string | Date): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.round(diffMs / 60000);
  const diffHours = Math.round(diffMs / 3600000);
  const diffDays = Math.round(diffMs / 86400000);

  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(date);
}

/** "2:05 PM" */
export function formatTime(input: string): string {
  return new Date(input).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** "Today", "Yesterday" or "Jul 2, 2026", by the reader's own calendar. */
export function formatDay(input: string): string {
  const day = formatDate(input);
  const now = new Date();
  if (day === formatDate(now)) return "Today";
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return day === formatDate(yesterday) ? "Yesterday" : day;
}

/** Midnight local time at the start of a "2026-03-01" day, `offset` days on.
 *  Undefined when the text isn't a day. */
export function startOfDay(day: string, offset = 0): string | undefined {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!parts) return undefined;
  const [year, month, date] = parts.slice(1).map(Number);
  const time = new Date(year, month - 1, date + offset);
  return isNaN(time.getTime()) ? undefined : time.toISOString();
}

/** "Mar 2 to Mar 8, 2026". Digest weeks run by UTC, up to but not including `end`. */
export function formatPeriod(start: string, end: string): string {
  const day = (time: number, options?: Intl.DateTimeFormatOptions) =>
    new Date(time).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
      ...options,
    });
  return `${day(Date.parse(start))} to ${day(Date.parse(end) - 1, { year: "numeric" })}`;
}
