import assert from "node:assert/strict";
import { test } from "node:test";
import { condenseDiff, diffText, hasMeaningfulChange } from "../src/shared/utils/diff";

test("whitespace differences are not changes", () => {
  const diff = diffText("Hello   world\n\nBye", "Hello world\n  Bye \n");
  assert.equal(hasMeaningfulChange(diff), false);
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
