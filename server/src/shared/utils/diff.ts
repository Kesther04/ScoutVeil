// src/shared/utils/diff.ts
import { diffLines as computeLineDiff } from "diff";

export type DiffLineType = "added" | "removed" | "context";

export type DiffLine = {
  type: DiffLineType;
  text: string;
};

export type TextDiffResult = {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
};

/** Generic line-level text diff, shared by anything that needs to compare
 *  two snapshots of text (website pages now, wayback/OSINT diffing later).
 *  Wraps the `diff` npm package and flattens its chunked output into a
 *  flat list of tagged lines the frontend can render directly. */
export function diffText(previous: string, next: string): TextDiffResult {
  const parts = computeLineDiff(previous, next);
  const lines: DiffLine[] = [];
  let addedCount = 0;
  let removedCount = 0;

  for (const part of parts) {
    const type: DiffLineType = part.added
      ? "added"
      : part.removed
      ? "removed"
      : "context";

    const partLines = part.value.split("\n").filter((line) => line.length > 0);

    for (const line of partLines) {
      lines.push({ type, text: line });
      if (type === "added") addedCount += 1;
      if (type === "removed") removedCount += 1;
    }
  }

  return { lines, addedCount, removedCount };
}

/** True if a diff actually changed anything (vs. whitespace-only noise
 *  from a re-scrape of an unchanged page). */
export function hasMeaningfulChange(result: TextDiffResult): boolean {
  return result.addedCount > 0 || result.removedCount > 0;
}
