import assert from "node:assert/strict";
import { test } from "node:test";
import { detectChange } from "../src/modules/signal-monitor/website/website.differ";
import { condenseDiff, diffText } from "../src/shared/utils/diff";

test("whitespace differences are not changes", () => {
  assert.equal(detectChange("homepage", "Hello   world\n\nBye", "Hello world\n  Bye \n"), null);
});

test("reports added and removed lines", () => {
  const diff = diffText("a\nb\nc", "a\nB\nc\nd");
  assert.equal(diff.addedCount, 2);
  assert.equal(diff.removedCount, 1);
});

test("appending a line doesn't mark the previous last line as changed", () => {
  const diff = diffText("a\nb", "a\nb\nc");
  assert.equal(diff.addedCount, 1);
  assert.equal(diff.removedCount, 0);
});

test("a price change on the pricing page is high severity and named", () => {
  const change = detectChange("pricing", "Pro $29 / month", "Pro $39 / month");
  assert.equal(change?.severity, "HIGH");
  assert.equal(change?.summary, "Pricing page changed: price points added $39; removed $29");
});

test("other edits are ranked by page", () => {
  assert.equal(detectChange("pricing", "Pro $29", "Pro $29\nSSO")?.severity, "MEDIUM");
  assert.equal(detectChange("homepage", "Now $29", "Now $39")?.severity, "LOW");
});

test("condensing keeps changes with context and counts the rest", () => {
  const page = Array.from({ length: 20 }, (_, i) => `line ${i}`);
  const edited = page.map((line, i) => (i === 10 ? "changed" : line));
  const lines = condenseDiff(diffText(page.join("\n"), edited.join("\n")).lines, 2);
  assert.deepEqual(
    lines.map((line) => line.type),
    ["gap", "context", "context", "removed", "added", "context", "context", "gap"]
  );
  assert.equal(lines[0]?.text, "8 unchanged lines");
});
