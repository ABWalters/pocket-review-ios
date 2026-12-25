// Keys for a keyboard (a computer's, or an iPad's). Typing in a field uses every key, and a key
// with Command, Control or Option belongs to the browser or the system.
export type Action =
  "next-hunk" | "previous-hunk" | "files" | "comments" | "close";

export interface KeyPress {
  readonly key: string;
  readonly metaKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
}

// One row per shortcut. `key` is the browser's name for it; `input` is the name the iPad's key
// commands use (see modules/readthrough-keys).
export const COMMANDS: readonly {
  action: Action;
  key: string;
  input: string;
}[] = [
  { action: "next-hunk", key: "j", input: "j" },
  { action: "previous-hunk", key: "k", input: "k" },
  { action: "files", key: "f", input: "f" },
  { action: "comments", key: "c", input: "c" },
  { action: "close", key: "Escape", input: "escape" },
];

const BY_KEY = new Map(
  COMMANDS.map((command) => [command.key, command.action]),
);

export function actionFor(press: KeyPress, typing: boolean): Action | null {
  if (typing || press.metaKey || press.ctrlKey || press.altKey) return null;
  return BY_KEY.get(press.key) ?? null;
}
