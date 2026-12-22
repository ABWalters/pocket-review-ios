import { expect, it } from "vitest";
import { diffRows } from "./diff-rows.ts";
import { patchLines } from "./patch.ts";

it("numbers the rows the same way notes quote them", () => {
  const patch = "@@ -3,3 +3,3 @@\n a\n-b\n+B\n c\n\\ No newline at end of file\n";
  const lines = diffRows(patch).flatMap((row) =>
    row.type === "line" ? [{ side: row.side, lineNumber: row.line, text: row.text }] : [],
  );
  expect(lines).toEqual(patchLines(patch));
});

const linesOf = (patch: string, options = {}) =>
  diffRows(patch, options).flatMap((row) => (row.type === "line" ? [row] : []));
const marked = (row: { text: string; marks: readonly { start: number; end: number; type: string }[] }) =>
  row.marks.map((mark) => `${mark.type}:${row.text.slice(mark.start, mark.end)}`);

it("marks the changed words of a replaced line", () => {
  const [del, add] = linesOf("@@ -1 +1 @@\n-const a = post(url);\n+const a = post(url, body);\n");
  expect(marked(del!)).toEqual([]);
  expect(marked(add!)).toEqual(["ins:, body"]);
});

it("pairs a removed line with the added line most like it, not with its position", () => {
  const rows = linesOf("@@ -1 +1,2 @@\n-return total + tax;\n+log(order);\n+return total + vat;\n");
  expect(rows.map(marked)).toEqual([["del:tax"], [], ["ins:vat"]]);
});

it("merges a re-wrapped and edited paragraph into one row with both line spans", () => {
  const patch = [
    "@@ -5,2 +8,3 @@",
    "-We try each delivery once, so your",
    "-endpoint must be online.",
    "+We try each delivery six",
    "+times, so your endpoint",
    "+must be online.",
  ].join("\n");
  const [row, ...rest] = linesOf(patch, { prose: true, merge: true });
  expect(rest).toEqual([]);
  expect(row).toMatchObject({ kind: "mod", line: 8, endLine: 10, old: { line: 5, endLine: 6 } });
  expect(marked(row!)).toEqual(["del:once", "ins:six times"]);
  expect(row!.quiet).toBeUndefined();
  // Without the merge, every line keeps its own row and number.
  expect(linesOf(patch, { prose: true }).map((r) => r.line)).toEqual([5, 6, 8, 9, 10]);
});

it("says when only the wrapping changed", () => {
  const [row] = linesOf("@@ -1,2 +1 @@\n-one two\n-three\n+one two three\n", { prose: true, merge: true });
  expect(row).toMatchObject({ kind: "mod", quiet: "spacing", marks: [] });
});

it("never joins list items or lines inside a code fence", () => {
  const list = linesOf("@@ -1,2 +1,2 @@\n-- add a timeout\n-- retry the call\n+- add a short timeout\n+- retry the call twice\n", { prose: true, merge: true });
  expect(list.map((r) => [r.line, r.endLine])).toEqual([[1, 1], [2, 2]]);
  const fenced = linesOf("@@ -1,3 +1,3 @@\n ```\n-run one --fast\n-run two --fast\n+run one --slow\n+run two --slow\n", { prose: true, merge: true });
  expect(fenced.slice(1).map((r) => [r.line, r.endLine])).toEqual([[2, 2], [3, 3]]);
});

it("keeps a change of indentation apart", () => {
  const rows = linesOf("@@ -1 +1 @@\n-- nested item\n+  - nested item\n", { prose: true, merge: true });
  expect(rows.map((r) => r.kind)).toEqual(["del", "add"]);
});

it("keeps apart a change of spacing that a merged row would hide", () => {
  for (const patch of [
    "@@ -1 +1 @@\n-Hello world  \n+Hello world\n",
    '@@ -1,2 +1,2 @@\n ```\n-"hello world"\n+"hello  world"\n',
  ]) {
    expect(linesOf(patch, { prose: true, merge: true }).some((row) => row.kind === "mod")).toBe(false);
  }
});

it("stays quick on a large block of long lines", () => {
  const line = (sign: string, i: number) => sign + Array.from({ length: 150 }, (_, w) => `w${(w * 7 + i) % 90}`).join(" ");
  const patch = ["@@ -1,50 +1,50 @@", ...Array.from({ length: 50 }, (_, i) => line("-", i)), ...Array.from({ length: 50 }, (_, i) => line("+", i))].join("\n");
  const start = Date.now();
  expect(linesOf(patch)).toHaveLength(100);
  expect(Date.now() - start).toBeLessThan(1500);
});
