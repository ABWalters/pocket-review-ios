// Reads a one-file unified patch into lines with their line numbers, so a note can quote the code
// it refers to. Line numbers follow the diff view: additions use new-file numbers, deletions use
// old-file numbers. Context lines appear on the additions side only.
import type { DraftSide } from "./draft.ts";

export interface PatchLine {
  readonly side: DraftSide;
  readonly lineNumber: number;
  readonly text: string;
}

// GitHub's per-file `patch` holds only the hunks. The diff library needs a full one-file git patch,
// so this adds the header lines. Use the hunks, not this, when reading line numbers.
export function toGitPatch(path: string, status: string, hunks: string): string {
  const oldName = status === "added" ? "/dev/null" : `a/${path}`;
  const newName = status === "removed" ? "/dev/null" : `b/${path}`;
  const body = hunks.endsWith("\n") ? hunks : `${hunks}\n`;
  return `diff --git a/${path} b/${path}\n--- ${oldName}\n+++ ${newName}\n${body}`;
}

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function patchLines(patch: string): PatchLine[] {
  const lines: PatchLine[] = [];
  let oldLine = 0;
  let newLine = 0;
  for (const raw of patch.split("\n")) {
    const hunk = HUNK.exec(raw);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
    } else if (raw.startsWith("+")) {
      lines.push({ side: "additions", lineNumber: newLine, text: raw.slice(1) });
      newLine += 1;
    } else if (raw.startsWith("-")) {
      lines.push({ side: "deletions", lineNumber: oldLine, text: raw.slice(1) });
      oldLine += 1;
    } else if (raw.startsWith(" ")) {
      lines.push({ side: "additions", lineNumber: newLine, text: raw.slice(1) });
      oldLine += 1;
      newLine += 1;
    }
  }
  return lines;
}

// The code on one side between two line numbers, inclusive, joined with newlines.
export function quotedLines(
  lines: readonly PatchLine[],
  side: DraftSide,
  from: number,
  to: number,
): string {
  return lines
    .filter((line) => line.side === side && line.lineNumber >= from && line.lineNumber <= to)
    .map((line) => line.text)
    .join("\n");
}
