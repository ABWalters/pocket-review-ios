import { expect, it } from "vitest";
import { currentHunk, hunksOf, targetHunk } from "./hunks.ts";

const patch = "@@ -1,4 +1,8 @@\n a\n-b\n+c\n@@ -20 +24,2 @@\n x\n+y\n";

it("reads each hunk's start lines from its header, in order", () => {
  expect(hunksOf("src/a.ts", patch)).toEqual([
    { path: "src/a.ts", index: 0, oldStart: 1, newStart: 1 },
    { path: "src/a.ts", index: 1, oldStart: 20, newStart: 24 },
  ]);
});

it("has no hunks for a file without a text patch", () => {
  expect(hunksOf("pnpm-lock.yaml", null)).toEqual([]);
});

it("moves forward to the first hunk below the threshold", () => {
  const tops = [-300, 40, 500];
  expect(targetHunk(tops, 100, 1)).toBe(2);
  expect(targetHunk(tops, 600, 1)).toBe(-1);
});

it("moves backward to the last hunk above the threshold", () => {
  const tops = [-300, 40, 500];
  expect(targetHunk(tops, 100, -1)).toBe(1);
  expect(targetHunk([150, 180], 100, -1)).toBe(-1);
});

it("reports the hunk the reader is in, or -1 before the first one", () => {
  expect(currentHunk([40, 500], 100)).toBe(0);
  expect(currentHunk([40, 500], 600)).toBe(1);
  expect(currentHunk([500], 100)).toBe(-1);
});
