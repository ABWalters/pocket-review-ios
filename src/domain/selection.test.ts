import { describe, expect, it } from "vitest";
import { applyCommittedRange, bottomOf, lineClickOutcome, tapRange, tapSpan } from "./selection.ts";

const tap = (line: number) => ({ start: line, end: line, side: "additions" as const });

it("keeps a fresh tap when nothing is selected", () => {
  expect(applyCommittedRange(null, tap(4))).toEqual(tap(4));
});

it("clears the selection when the library reports an unselect", () => {
  expect(applyCommittedRange(tap(4), null)).toBeNull();
});

it("extends from the first tapped line to the second tap", () => {
  expect(applyCommittedRange(tap(4), tap(9))).toEqual({
    start: 4,
    side: "additions",
    end: 9,
    endSide: "additions",
  });
});

it("extends upwards when the second tap is above the anchor", () => {
  const range = applyCommittedRange(tap(9), tap(4));
  expect(range).toEqual({ start: 9, side: "additions", end: 4, endSide: "additions" });
  expect(bottomOf(range!)).toEqual({ lineNumber: 9, side: "additions" });
});

it("clears a range when a single tap lands inside it, including on the anchor", () => {
  const range = { start: 2, side: "additions" as const, end: 6, endSide: "additions" as const };
  expect(applyCommittedRange(range, tap(4))).toBeNull();
  expect(applyCommittedRange(range, tap(2))).toBeNull();
});

it("uses a drag's range as it is", () => {
  const drag = { start: 2, side: "additions" as const, end: 6, endSide: "additions" as const };
  expect(applyCommittedRange(tap(4), drag)).toEqual(drag);
});

it("puts the composer under the lower end of a range", () => {
  const range = { start: 3, side: "deletions" as const, end: 7, endSide: "additions" as const };
  expect(bottomOf(range)).toEqual({ lineNumber: 7, side: "additions" });
  expect(bottomOf(tap(5))).toEqual({ lineNumber: 5, side: "additions" });
});

it("starts a new selection when a single tap lands on the other side", () => {
  const removedTap = {
    start: 3,
    side: "deletions" as const,
    end: 3,
    endSide: "deletions" as const,
  };
  expect(applyCommittedRange(tap(4), removedTap)).toEqual(removedTap);
});

it("keeps only the first line of a drag that crosses from removed to added lines", () => {
  const crossing = {
    start: 2,
    side: "deletions" as const,
    end: 3,
    endSide: "additions" as const,
  };
  const range = applyCommittedRange(null, crossing);
  expect(range).toEqual({ start: 2, side: "deletions", end: 2, endSide: "deletions" });
  expect(bottomOf(range!)).toEqual({ lineNumber: 2, side: "deletions" });
});

describe("lineClickOutcome", () => {
  const idle = { x: 100, y: 200, textSelectedBefore: false };
  const withText = { x: 100, y: 200, textSelectedBefore: true };

  it("selects the line on a tap in place with no text selected", () => {
    expect(lineClickOutcome(idle, { x: 100, y: 200 }, "")).toBe("select");
    expect(lineClickOutcome(idle, { x: 104, y: 203 }, "")).toBe("select");
  });

  it("clears native text that was selected before the press, as after a drag", () => {
    expect(lineClickOutcome(withText, { x: 100, y: 200 }, "return 1000")).toBe("clear-text");
    expect(lineClickOutcome(withText, { x: 104, y: 203 }, "return 1000")).toBe("clear-text");
  });

  it("keeps a selection that the current gesture created, as a double-click on a word", () => {
    // The browser selects the word between the two clicks, so the second click sees text.
    expect(lineClickOutcome(idle, { x: 100, y: 200 }, "return")).toBe("ignore");
    expect(lineClickOutcome(idle, { x: 102, y: 201 }, "return 1000")).toBe("ignore");
  });

  it("ignores a drag or a scroll past the slop", () => {
    expect(lineClickOutcome(idle, { x: 100, y: 220 }, "")).toBe("ignore");
    expect(lineClickOutcome(withText, { x: 130, y: 200 }, "return 1000")).toBe("ignore");
  });

  it("ignores a click with no recorded press", () => {
    expect(lineClickOutcome(null, { x: 100, y: 200 }, "")).toBe("ignore");
  });

  it("selects the line on the tap after the text selection is cleared", () => {
    // The first tap clears the text. Once nothing is selected, the next tap selects the line.
    expect(lineClickOutcome(withText, { x: 100, y: 200 }, "return 1000")).toBe("clear-text");
    expect(lineClickOutcome(idle, { x: 100, y: 200 }, "")).toBe("select");
  });
});

describe("tapRange", () => {
  it("selects that one line on its side", () => {
    expect(tapRange(7, "deletions")).toEqual({ start: 7, end: 7, side: "deletions" });
  });

  it("extends the selection when a later tap lands on another line", () => {
    expect(applyCommittedRange(tapRange(4, "additions"), tapRange(9, "additions"))).toEqual({
      start: 4,
      side: "additions",
      end: 9,
      endSide: "additions",
    });
  });
});

it("takes a row of several lines as a whole, and extends over it", () => {
  expect(tapSpan(null, "additions", 8, 10)).toEqual({ start: 8, end: 10, side: "additions" });
  expect(tapSpan({ start: 4, end: 4, side: "additions" }, "additions", 8, 10)).toEqual({ start: 4, end: 10, side: "additions" });
  expect(tapSpan({ start: 8, end: 10, side: "additions" }, "additions", 8, 10)).toBeNull();
  // The old side of a merged row starts a new selection.
  expect(tapSpan({ start: 8, end: 10, side: "additions" }, "deletions", 5, 6)).toEqual({ start: 5, end: 6, side: "deletions" });
});
