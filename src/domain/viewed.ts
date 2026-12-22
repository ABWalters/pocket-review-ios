// "Viewed" marks. A file counts as viewed only while its patch is the same as when it was marked,
// so a push that changes the file un-views it.

// FNV-1a, a small non-cryptographic hash. It only has to notice that a patch changed.
export function patchFingerprint(patch: string | null): string {
  let hash = 0x811c9dc5;
  for (const char of patch ?? "") {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export type Marks = Readonly<Record<string, string>>;

export const isViewed = (marks: Marks, path: string, patch: string | null): boolean =>
  marks[path] === patchFingerprint(patch);

export function withMark(marks: Marks, path: string, patch: string | null, on: boolean): Marks {
  const next = { ...marks };
  if (on) next[path] = patchFingerprint(patch);
  else delete next[path];
  return next;
}
