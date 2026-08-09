// import * as diff from "diff";
// import crypto from "crypto";
// import type { DiffResult } from "./website.types";

// /**
//  * Generates a SHA-256 hash of normalized content to detect exact matches instantly
//  */
// export function generateContentHash(content: string): string {
//   return crypto.createHash("sha256").update(content).digest("hex");
// }

// /**
//  * Computes a line-by-line diff between two text snapshots with noise filtering
//  */
// export function computeTextDiff(
//   oldText: string,
//   newText: string,
//   maxSummaryLength = 2000
// ): DiffResult {
//   const changes = diff.diffLines(oldText, newText, { ignoreWhitespace: true });

//   let addedLines = 0;
//   let removedLines = 0;
//   const summaryParts: string[] = [];

//   for (const change of changes) {
//     // Extract non-empty trimmed lines
//     const lines = change.value
//       .split("\n")
//       .map((line: any) => line.trim())
//       .filter((line: any) => line.length > 0);

//     if (lines.length === 0) continue;

//     if (change.added) {
//       addedLines += lines.length;
//       lines.forEach((line: any) => summaryParts.push(`+ ${line}`));
//     } else if (change.removed) {
//       removedLines += lines.length;
//       lines.forEach((line: any) => summaryParts.push(`- ${line}`));
//     }
//   }

//   const hasChanges = addedLines > 0 || removedLines > 0;
//   let diffSummary = summaryParts.join("\n");

//   // Safety check: Truncate diff summary if it exceeds database storage limits
//   if (diffSummary.length > maxSummaryLength) {
//     diffSummary =
//       diffSummary.slice(0, maxSummaryLength) +
//       `\n... [Diff truncated: ${addedLines} lines added, ${removedLines} lines removed]`;
//   }

//   return {
//     hasChanges,
//     diffSummary: hasChanges ? diffSummary : "No significant changes detected.",
//     addedLines,
//     removedLines,
//   };
// }

// src/modules/signal-monitor/website/website.differ.ts
import { createHash } from "crypto";
import { diffText, hasMeaningfulChange } from "../../../shared/utils/diff";
import type { WebsitePageType } from "../../../shared/utils/domainParser";
import type { StoredDiff } from "./website.types";

export function hashContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

export type ComparisonResult = {
  changed: boolean;
  diff: StoredDiff | null;
  summary: string | null;
};

/** Compares a freshly scraped page against the last known snapshot text
 *  and, if it changed, produces both the structured diff (stored on the
 *  new snapshot) and a short human-readable summary (stored on the
 *  ChangeLog entry the frontend's change feed reads from). */
export function compareSnapshot(
  pageType: WebsitePageType,
  previousContent: string | null,
  nextContent: string
): ComparisonResult {
  if (previousContent === null) {
    // First snapshot ever for this page — nothing to diff against, so
    // it's a baseline, not a "change".
    return { changed: false, diff: null, summary: null };
  }

  const result = diffText(previousContent, nextContent);

  if (!hasMeaningfulChange(result)) {
    return { changed: false, diff: null, summary: null };
  }

  const pageLabel = pageType === "pricing" ? "Pricing page" : "Homepage";
  const summary = `${pageLabel} changed — ${result.addedCount} line${
    result.addedCount === 1 ? "" : "s"
  } added, ${result.removedCount} removed`;

  return {
    changed: true,
    diff: {
      lines: result.lines,
      addedCount: result.addedCount,
      removedCount: result.removedCount,
    },
    summary,
  };
}
