// The prompt that helps speech-to-text spell code words. It names the pull request's changed files
// and a few symbols declared in the added lines. It is bounded, so a huge diff stays cheap.
import type { PullFile } from "./pull-request.ts";

export const MAX_PROMPT_CHARS = 600;
const MAX_SYMBOLS = 25;
const DECLARATION = /\b(?:function|class|interface|type|enum|const|let)\s+([A-Za-z_$][\w$]{2,})/g;

// Declared names from the added lines of the patches, in order of first appearance.
export function symbolsFrom(files: ReadonlyArray<Pick<PullFile, "patch">>): string[] {
  const found = new Set<string>();
  for (const file of files) {
    for (const line of (file.patch ?? "").split("\n")) {
      if (!line.startsWith("+") || line.startsWith("+++")) {
        continue;
      }
      for (const match of line.matchAll(DECLARATION)) {
        if (match[1]) {
          found.add(match[1]);
        }
      }
    }
  }
  return [...found].slice(0, MAX_SYMBOLS);
}

// "Label: a, b, c." using as many items as fit in the budget. Whole items only, never cut mid-name.
function listWithin(label: string, items: readonly string[], budget: number): string {
  let list = "";
  for (const item of items) {
    const next = list === "" ? item : `${list}, ${item}`;
    if (`${label}: ${next}.`.length > budget) {
      break;
    }
    list = next;
  }
  return list === "" ? "" : `${label}: ${list}.`;
}

// Files get at most 340 characters; symbols get whatever room is left under MAX_PROMPT_CHARS.
export function buildPrompt(files: ReadonlyArray<PullFile>): string {
  const intro = "Code review notes.";
  const paths = listWithin(
    "Files",
    files.map((file) => file.path),
    340,
  );
  const used = [intro, paths].filter((part) => part !== "").join(" ");
  const symbols = listWithin("Symbols", symbolsFrom(files), MAX_PROMPT_CHARS - used.length - 1);
  return [used, symbols].filter((part) => part !== "").join(" ");
}
