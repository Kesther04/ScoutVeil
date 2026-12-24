/**
 * Calculates the next scan execution time based on hours offset (e.g. +24 hours)
 */
export function getNextScanDate(hoursFromNow = 24): Date {
  const date = new Date();
  date.setHours(date.getHours() + hoursFromNow);
  return date;
}

/**
 * Formats dates for human-readable change logs (e.g., "Aug 9, 2026")
 */
export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Checks if a given timestamp is older than X minutes (useful for job throttling)
 */
export function isOlderThanMinutes(date: Date, minutes: number): boolean {
  const diffInMs = new Date().getTime() - new Date(date).getTime();
  return diffInMs > minutes * 60 * 1000;
}
