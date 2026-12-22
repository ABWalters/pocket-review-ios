import { expect, it } from "vitest";
import { bottomOf, tapSpan } from "./selection.ts";

const range = (start: number, end: number) => ({ start, end, side: "additions" as const });

it("selects a tapped row, extends to another and clears on a tap inside", () => {
  expect(tapSpan(null, "additions", 4, 4)).toEqual(range(4, 4));
  expect(tapSpan(range(4, 4), "additions", 9, 9)).toEqual(range(4, 9));
  expect(tapSpan(range(9, 9), "additions", 4, 4)).toEqual(range(4, 9));
  expect(tapSpan(range(4, 9), "additions", 6, 6)).toBeNull();
});

it("takes a row of several lines as a whole and never drops lines when extending", () => {
  expect(tapSpan(null, "additions", 8, 10)).toEqual(range(8, 10));
  expect(tapSpan(range(4, 4), "additions", 8, 10)).toEqual(range(4, 10));
  expect(tapSpan(range(8, 10), "additions", 6, 6)).toEqual(range(6, 10));
  expect(tapSpan(range(8, 10), "additions", 8, 10)).toBeNull();
});

it("starts a new selection on the other side", () => {
  expect(tapSpan(range(8, 10), "deletions", 5, 6)).toEqual({ start: 5, end: 6, side: "deletions" });
});

it("puts the composer under the lower end of a range", () => {
  expect(bottomOf(range(9, 4))).toEqual({ lineNumber: 9, side: "additions" });
});
