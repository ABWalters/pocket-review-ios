// A selected span of diff lines.
export type SelectionSide = "additions" | "deletions";
export interface SelectedLineRange {
  start: number;
  side?: SelectionSide;
  end: number;
  endSide?: SelectionSide;
}
