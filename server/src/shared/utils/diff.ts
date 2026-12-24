import { diffLines as computeLineDiff } from "diff";

/** "gap" stands in for a run of unchanged lines that condenseDiff left out. */
export type DiffLineType = "added" | "removed" | "context" | "gap";

export type DiffLine = {
  type: DiffLineType;
  text: string;
};

export type TextDiffResult = {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
};

/** Tidies whitespace so re-scraping an unchanged page yields identical text. */
export function normalizeText(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Line-level diff of two texts, ignoring whitespace. Shared by anything that
 *  compares snapshots (website pages now, Wayback captures later). Mirrored
 *  by the client's shared/utils/diff.ts. */
export function diffText(previous: string, next: string): TextDiffResult {
  // The trailing newline keeps the last line from differing only by its ending.
  const parts = computeLineDiff(`${normalizeText(previous)}\n`, `${normalizeText(next)}\n`);
  const lines = parts.flatMap((part) => {
    const type: DiffLineType = part.added ? "added" : part.removed ? "removed" : "context";
    return part.value
      .split("\n")
      .filter(Boolean)
      .map((text) => ({ type, text }));
  });

  return {
    lines,
    addedCount: lines.filter((line) => line.type === "added").length,
    removedCount: lines.filter((line) => line.type === "removed").length,
  };
}

export function hasMeaningfulChange(result: TextDiffResult): boolean {
  return result.addedCount > 0 || result.removedCount > 0;
}

/** Keeps the changes plus a few lines around each, and replaces the rest of
 *  the page with "gap" markers. */
export function condenseDiff(lines: DiffLine[], contextSize = 3): DiffLine[] {
  const keep = new Set<number>();
  lines.forEach((line, index) => {
    if (line.type !== "added" && line.type !== "removed") return;
    for (let i = index - contextSize; i <= index + contextSize; i++) keep.add(i);
  });

  const result: DiffLine[] = [];
  let skipped = 0;
  const flushGap = () => {
    if (skipped > 0) {
      result.push({ type: "gap", text: `${skipped} unchanged line${skipped === 1 ? "" : "s"}` });
    }
    skipped = 0;
  };

  lines.forEach((line, index) => {
    if (keep.has(index)) {
      flushGap();
      result.push(line);
    } else {
      skipped++;
    }
  });
  flushGap();
  return result;
}
