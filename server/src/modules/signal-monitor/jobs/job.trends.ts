import type { DepartmentMixDTO } from "./job.types";

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 14;
const HISTORY_DAYS = 84;
const MAX_WEEKS = 12;
export const UNSORTED = "Unsorted";

type PostingDates = {
  department: string | null;
  postedAt: Date | null;
  scannedAt: Date;
  removedAt: Date | null;
};

export type HiringSurge = { department: string; opened: number; usual: number };

/** Departments that opened far more roles in the last two weeks than they
 *  usually do. A handful at once is needed, so going from none to two doesn't
 *  count. Roles with no known start date are left out. */
export function findSurges(postings: PostingDates[], now = new Date()): HiringSurge[] {
  const counts = new Map<string, { recent: number; before: number }>();
  for (const { department, postedAt } of postings) {
    if (!department || department === "Other" || !postedAt) continue;
    const age = (now.getTime() - postedAt.getTime()) / DAY_MS;
    if (age > RECENT_DAYS + HISTORY_DAYS) continue;
    const count = counts.get(department) ?? { recent: 0, before: 0 };
    if (age <= RECENT_DAYS) count.recent++;
    else count.before++;
    counts.set(department, count);
  }

  return [...counts]
    .map(([department, { recent, before }]) => ({
      department,
      opened: recent,
      usual: before / (HISTORY_DAYS / RECENT_DAYS),
    }))
    .filter(({ opened, usual }) => opened >= 3 && opened >= usual * 2 + 1)
    .sort((a, b) => b.opened - a.opened);
}

/** Open roles per department now, and week by week since tracking began.
 *  Nothing is shown for before that, because roles that had already closed
 *  can't be known. */
export function buildDepartmentMix(postings: PostingDates[], now = new Date()): DepartmentMixDTO {
  const open = new Map<string, { open: number; openedRecently: number }>();
  for (const posting of postings) {
    if (posting.removedAt) continue;
    const name = posting.department ?? UNSORTED;
    const entry = open.get(name) ?? { open: 0, openedRecently: 0 };
    entry.open++;
    if (posting.postedAt && now.getTime() - posting.postedAt.getTime() <= RECENT_DAYS * DAY_MS) {
      entry.openedRecently++;
    }
    open.set(name, entry);
  }

  return {
    departments: [...open]
      .map(([department, counts]) => ({ department, ...counts }))
      .sort((a, b) => b.open - a.open || a.department.localeCompare(b.department)),
    weeks: buildWeeks(postings, now),
  };
}

function buildWeeks(postings: PostingDates[], now: Date): DepartmentMixDTO["weeks"] {
  if (postings.length === 0) return [];
  const trackedSince = Math.min(...postings.map(({ scannedAt }) => scannedAt.getTime()));
  const weeks: DepartmentMixDTO["weeks"] = [];

  for (let back = 0; back < MAX_WEEKS; back++) {
    const end = now.getTime() - back * 7 * DAY_MS;
    if (end < trackedSince) break;
    const counts: Record<string, number> = {};
    for (const { department, scannedAt, removedAt } of postings) {
      const isOpen = scannedAt.getTime() <= end && (!removedAt || removedAt.getTime() > end);
      if (!isOpen) continue;
      const name = department ?? UNSORTED;
      counts[name] = (counts[name] ?? 0) + 1;
    }
    weeks.unshift({ weekEnding: new Date(end).toISOString(), counts });
  }
  return weeks;
}
