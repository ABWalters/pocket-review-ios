// Line selection rules for the diff view: the first tap selects a row, a tap elsewhere on the same
// side extends the selection, and a tap inside it clears it.
import type { SelectedLineRange, SelectionSide } from "./range.ts";

export interface LinePoint {
  lineNumber: number;
  side: SelectionSide;
}

// Returns the lowest line of a selection in reading order. A composer sits under this line.
export function bottomOf(range: SelectedLineRange): LinePoint {
  const side = range.side ?? "additions";
  const endSide = range.endSide ?? side;
  if (side === endSide) {
    return { lineNumber: Math.max(range.start, range.end), side };
  }
  return { lineNumber: range.end, side: endSide };
}

// A tap on a row that stands for lines `from` to `to` (one line, except in merged prose). A comment
// covers one side, so a tap on the other side starts a new selection. Extending never drops lines.
export function tapSpan(
  current: SelectedLineRange | null,
  side: SelectionSide,
  from: number,
  to: number,
): SelectedLineRange | null {
  if (current === null || (current.side ?? "additions") !== side) return { start: from, end: to, side };
  const low = Math.min(current.start, current.end);
  const high = Math.max(current.start, current.end);
  if (from >= low && to <= high) return null;
  return { start: Math.min(low, from), end: Math.max(high, to), side };
}
