// Which new-file lines a hunk shows, and which of them it adds. Kept apart from the diff-line
// helpers in patch.ts so the Markdown rules can use it without the note-quoting code.
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

// Walks the hunks of a per-file patch and reports each new-file line it shows: added and context
// lines. Removed lines have no new-file number and are skipped.
function newFileLines(patch: string | null): Array<{ line: number; added: boolean }> {
  const seen: Array<{ line: number; added: boolean }> = [];
  let newLine = 0;
  for (const raw of (patch ?? "").split("\n")) {
    const hunk = HUNK.exec(raw);
    if (hunk) {
      newLine = Number(hunk[2]);
    } else if (raw.startsWith("+")) {
      seen.push({ line: newLine, added: true });
      newLine += 1;
    } else if (raw.startsWith(" ")) {
      seen.push({ line: newLine, added: false });
      newLine += 1;
    }
  }
  return seen;
}

// The new-file lines the patch adds. Context lines and removed lines are not counted.
export function addedLineNumbers(patch: string | null): Set<number> {
  return new Set(newFileLines(patch).flatMap((entry) => (entry.added ? [entry.line] : [])));
}

// Every new-file line the Diff shows for this file: added and context lines.
export function shownLineNumbers(patch: string | null): Set<number> {
  return new Set(newFileLines(patch).map((entry) => entry.line));
}
