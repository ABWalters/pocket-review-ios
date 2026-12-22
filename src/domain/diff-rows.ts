// The rows of one file's diff. Line numbers follow patch.ts: additions and context use new-file
// numbers, removed lines use old-file numbers.
import type { LineSide } from "./draft.ts";

export type DiffRow =
  | { readonly type: "hunk"; readonly index: number; readonly header: string }
  | {
      readonly type: "line";
      readonly kind: "context" | "add" | "del";
      readonly side: LineSide;
      readonly line: number;
      readonly text: string;
    };

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

export function diffRows(patch: string): DiffRow[] {
  const rows: DiffRow[] = [];
  let oldLine = 0;
  let newLine = 0;
  let hunk = 0;
  for (const raw of patch.split("\n")) {
    const match = HUNK.exec(raw);
    const text = raw.slice(1);
    if (match) {
      oldLine = Number(match[1]);
      newLine = Number(match[2]);
      rows.push({ type: "hunk", index: hunk++, header: raw });
    } else if (raw.startsWith("+")) {
      rows.push({ type: "line", kind: "add", side: "additions", line: newLine++, text });
    } else if (raw.startsWith("-")) {
      rows.push({ type: "line", kind: "del", side: "deletions", line: oldLine++, text });
    } else if (raw.startsWith(" ")) {
      rows.push({ type: "line", kind: "context", side: "additions", line: newLine++, text });
      oldLine++;
    }
  }
  return rows;
}
