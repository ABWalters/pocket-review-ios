// Keys for a keyboard (a computer's, or an iPad's on the web). Typing in a field uses every key,
// and a key with Command, Control or Option belongs to the browser or the system.
export type Action = "next-hunk" | "previous-hunk" | "files" | "comments" | "close";

export interface KeyPress {
  readonly key: string;
  readonly metaKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
}

const BINDINGS = new Map<string, Action>([
  ["j", "next-hunk"],
  ["k", "previous-hunk"],
  ["f", "files"],
  ["c", "comments"],
  ["Escape", "close"],
]);

export function actionFor(press: KeyPress, typing: boolean): Action | null {
  if (typing || press.metaKey || press.ctrlKey || press.altKey) return null;
  return BINDINGS.get(press.key) ?? null;
}
