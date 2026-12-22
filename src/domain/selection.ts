// Line selection rules for the diff view. The diff library selects a range when the user drags or
// taps a line number. This file adds one rule on top: a single-line tap after a selection extends
// that selection, so the first tap sets the anchor and the second tap sets the other end.
import type { SelectedLineRange, SelectionSide } from "./range.ts";

export interface LinePoint {
  lineNumber: number;
  side: SelectionSide;
}

// Returns the lowest line of a selection in reading order. A composer sits under this line.
export function bottomOf(range: SelectedLineRange): LinePoint {
  const side = range.side ?? "additions";
  if (range.end > range.start) {
    return { lineNumber: range.end, side: range.endSide ?? side };
  }
  return { lineNumber: range.start, side };
}

// Combines the selection the user had with the one the diff library just committed.
// `current` is the selection on screen; `committed` is what the library reports after a tap or drag.
export function applyCommittedRange(
  current: SelectedLineRange | null,
  reported: SelectedLineRange | null,
): SelectedLineRange | null {
  const committed = reported === null ? null : keepOneSide(reported);
  if (committed === null || current === null) {
    return committed;
  }
  const currentSide = current.side ?? "additions";
  if (committed.side !== currentSide) {
    // A tap on the other side (removed or added) starts a new selection. One note covers one side.
    return committed;
  }
  if (committed.start !== committed.end) {
    // A drag made a fresh multi-line range on one side. Use it as it is.
    return committed;
  }
  const low = Math.min(current.start, current.end);
  const high = Math.max(current.start, current.end);
  if (committed.start >= low && committed.start <= high) {
    // A tap inside the selection clears it.
    return null;
  }
  // A single-line tap outside the selection extends it from its first line (the anchor).
  return {
    start: current.start,
    side: currentSide,
    end: committed.start,
    endSide: currentSide,
  };
}

// A note covers one side of the diff. A drag that crosses from removed to added lines keeps only
// its first line, so the saved note matches the side it starts on.
export function keepOneSide(range: SelectedLineRange): SelectedLineRange {
  const side = range.side ?? "additions";
  const endSide = range.endSide ?? side;
  if (endSide === side) {
    return range;
  }
  return { start: range.start, side, end: range.start, endSide: side };
}

// How far a pointer may move between press and release and still count as a tap. Past this, the
// gesture was a scroll or a drag.
export const TAP_SLOP_PX = 6;

export interface ScreenPoint {
  x: number;
  y: number;
}

// A pointer press on the diff. `textSelectedBefore` says whether native text was already selected
// when the press began, so a selection the gesture itself creates (a double-click on a word) can
// be told apart from leftover text.
export interface TapPress extends ScreenPoint {
  readonly textSelectedBefore: boolean;
}

// What a click on a code line does. "select" selects the line. "clear-text" drops native text
// selection that existed before the gesture (left by a long press or drag), so the next tap can
// select the line. "ignore" is a drag or scroll, a click with no recorded press, or a click whose
// own gesture created the selection (for example a double-click on a word), which is kept.
export type LineClickOutcome = "select" | "clear-text" | "ignore";

export function lineClickOutcome(
  down: TapPress | null,
  up: ScreenPoint,
  selectedText: string,
): LineClickOutcome {
  if (down === null || Math.hypot(up.x - down.x, up.y - down.y) > TAP_SLOP_PX) {
    return "ignore";
  }
  if (selectedText === "") {
    return "select";
  }
  return down.textSelectedBefore ? "clear-text" : "ignore";
}

// The selection one tap on a code line makes: that one line, on the side it sits on.
export function tapRange(lineNumber: number, side: SelectionSide): SelectedLineRange {
  return { start: lineNumber, end: lineNumber, side };
}

// A tap on a row. A row of one line behaves as above; a row that stands for several lines (merged
// prose) selects them all, and extends an open selection to cover them.
export function tapSpan(
  current: SelectedLineRange | null,
  side: SelectionSide,
  from: number,
  to: number,
): SelectedLineRange | null {
  const whole: SelectedLineRange = { start: from, end: to, side };
  if (current === null || (current.side ?? "additions") !== side) return whole;
  if (from === to) return applyCommittedRange(current, tapRange(from, side));
  const low = Math.min(current.start, current.end);
  const high = Math.max(current.start, current.end);
  if (from >= low && to <= high) return null;
  return { start: Math.min(low, from), end: Math.max(high, to), side };
}
