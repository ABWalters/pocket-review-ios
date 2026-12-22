// Hunks of a file's patch, and the choice of the next or previous one from where the screen is.

export interface HunkMark {
  readonly path: string;
  // Position of the hunk in its file, from 0.
  readonly index: number;
  readonly oldStart: number;
  readonly newStart: number;
}

const HUNK_HEADER = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

// The hunks of one file, read from the @@ headers of its patch. A file with no text patch has none.
export function hunksOf(path: string, patch: string | null): HunkMark[] {
  if (patch === null) {
    return [];
  }
  const marks: HunkMark[] = [];
  for (const line of patch.split("\n")) {
    const match = HUNK_HEADER.exec(line);
    if (match) {
      marks.push({
        path,
        index: marks.length,
        oldStart: Number(match[1]),
        newStart: Number(match[2]),
      });
    }
  }
  return marks;
}

// Picks the hunk to scroll to, given the screen position (`tops`, in reading order) of each hunk.
// `threshold` is the line that counts as "here": the top of the screen below the sticky bars.
// Forward goes to the first hunk below the line; backward to the last hunk above it. Returns -1
// when there is no such hunk.
export function targetHunk(tops: readonly number[], threshold: number, step: 1 | -1): number {
  if (step === 1) {
    return tops.findIndex((top) => top > threshold + 1);
  }
  for (let index = tops.length - 1; index >= 0; index--) {
    if ((tops[index] ?? Infinity) < threshold - 1) {
      return index;
    }
  }
  return -1;
}

// The hunk the reader is in: the last one whose top is at or above the threshold. -1 when none.
export function currentHunk(tops: readonly number[], threshold: number): number {
  let current = -1;
  tops.forEach((top, index) => {
    if (top <= threshold) {
      current = index;
    }
  });
  return current;
}
