import { diffLines as computeLineDiff } from "diff";

/** "gap" stands in for a run of unchanged lines that condenseDiff left out. */
export type DiffLine = {
  type: "added" | "removed" | "context" | "gap";
  text: string;
};

export type TextDiffResult = {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
};

function normalizeText(text: string): string {
  return text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Line-level diff of two texts, ignoring whitespace. Same rules as the
 *  server's shared/utils/diff.ts, for comparing texts already on the client. */
export function diffText(previous: string, next: string): TextDiffResult {
  const parts = computeLineDiff(`${normalizeText(previous)}\n`, `${normalizeText(next)}\n`);
  const lines = parts.flatMap((part) => {
    const type: DiffLine["type"] = part.added ? "added" : part.removed ? "removed" : "context";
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
