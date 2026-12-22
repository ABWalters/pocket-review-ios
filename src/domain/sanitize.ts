// Cleans the text that goes into a prompt for a coding agent. Invisible characters can hide
// instructions that a reader never sees in the copied text, so they are removed. New notes are cleaned
// before they are stored, and the feedback text cleans again when it is built, so rows
// written before this rule are safe too.

export const MAX_QUOTE_CHARS = 4000;
export const MAX_ARTIFACT_NAME_CHARS = 200;
export const MAX_COMMIT_CHARS = 64;

// Format and control characters (Unicode categories Cf and Cc), plus the tag block U+E0000 to
// U+E007F, which many renderers show as nothing.
const HIDDEN = /[\p{Cf}\p{Cc}\u{E0000}-\u{E007F}]/gu;

// Removes hidden characters, except the ones listed in `keep`.
function removeHidden(text: string, keep: string): string {
  return text.replace(HIDDEN, (character) => (keep.includes(character) ? character : ""));
}

// The first `max` characters (code points, so no character is cut in half).
function capChars(text: string, max: number): string {
  return Array.from(text).slice(0, max).join("");
}

// A quoted passage: line breaks and tabs stay, every other hidden character goes. Carriage returns
// become line breaks, so the quote is one clean block.
export function cleanQuote(text: string): string {
  const lines = removeHidden(text.replace(/\r\n?/g, "\n"), "\n\t");
  return capChars(lines, MAX_QUOTE_CHARS);
}

// An artifact's name on one line. Double quotes become single quotes, since the copied text wraps
// the name in double quotes.
export function cleanArtifactName(name: string): string {
  // Whitespace becomes a space first, so a line break does not join two words.
  const flat = removeHidden(name.replace(/\s+/g, " "), "")
    .replace(/\s+/g, " ")
    .replace(/"/g, "'")
    .trim();
  return capChars(flat, MAX_ARTIFACT_NAME_CHARS);
}

// A commit as the copied text shows it: hexadecimal only. Anything else is dropped (null).
export function cleanCommit(sha: string | null): string | null {
  if (sha === null) {
    return null;
  }
  const clean = capChars(removeHidden(sha, "").trim(), MAX_COMMIT_CHARS);
  return /^[0-9a-f]+$/i.test(clean) ? clean : null;
}
