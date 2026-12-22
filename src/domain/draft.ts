// Drafts are notes on a pull request. They stay on the device and are never posted to GitHub.
import { cleanArtifactName, cleanCommit, cleanQuote } from "./sanitize.ts";

// "change" asks for a code change. "ask" asks a question first.
export type DraftKind = "change" | "ask";

// Where a note points. "additions" and "deletions" are lines of the diff (unified view uses both).
// "file" is a note on a whole file; "general" is a note on the pull request; "artifact" is a note
// on one pull request artifact, with the text it quotes (if any).
export type DraftSide = "additions" | "deletions" | "file" | "general" | "artifact";
export type LineSide = "additions" | "deletions";

// The artifact a note is about. `commit` is the commit the artifact describes, or null.
export interface ArtifactNote {
  readonly name: string;
  readonly commit: string | null;
}

export interface Draft {
  readonly id: string;
  readonly prId: string;
  readonly headSha: string;
  // The file path. Empty for a general note.
  readonly path: string;
  readonly side: DraftSide;
  // Zero for file and general notes, which have no lines.
  readonly startLine: number;
  readonly endLine: number;
  readonly quotedLines: string;
  readonly body: string;
  readonly kind: DraftKind;
  readonly createdAt: string;
  // Set on an "artifact" note only. Notes written before artifacts existed have null.
  readonly artifact: ArtifactNote | null;
  // True when the pull request head has moved since the draft was written. The line numbers may
  // no longer match, so the note is shown as outdated. Re-anchoring is not built yet.
  readonly outdated: boolean;
}

export interface CreateDraft {
  readonly headSha: string;
  readonly path: string;
  readonly side: DraftSide;
  readonly startLine: number;
  readonly endLine: number;
  readonly quotedLines: string;
  readonly body: string;
  readonly kind: DraftKind;
  // Required with side "artifact". Optional for other kinds of note.
  readonly artifact?: ArtifactNote | null | undefined;
}

export interface UpdateDraft {
  readonly body: string;
  readonly kind: DraftKind;
}

// A new note with the parts that reach the copied text cleaned. This version is stored.
export function cleanCreateDraft(draft: CreateDraft): CreateDraft {
  return {
    ...draft,
    quotedLines: cleanQuote(draft.quotedLines),
    artifact: draft.artifact
      ? { name: cleanArtifactName(draft.artifact.name), commit: cleanCommit(draft.artifact.commit) }
      : draft.artifact,
  };
}

// True for a note on lines of the diff, which sits under a line in the diff view.
export function isLineDraft(draft: Draft): draft is Draft & { side: LineSide } {
  return draft.side === "additions" || draft.side === "deletions";
}

// True when a note's line or file anchor may no longer match the head. A note on an artifact is
// tied to the artifact's own commit, so the head moving does not outdate it.
export function outdatedOf(draft: Pick<Draft, "side" | "headSha">, headSha: string): boolean {
  return draft.side !== "artifact" && draft.headSha !== headSha;
}

// Returns why a new draft is not valid, or null when it is. Such a note is refused.
export function draftProblem(
  draft: Pick<CreateDraft, "side" | "path" | "startLine" | "endLine" | "body" | "artifact">,
): string | null {
  if (draft.body.trim() === "") {
    return "The comment is empty";
  }
  if (draft.side === "artifact") {
    if (!draft.artifact || draft.artifact.name.trim() === "") {
      return "An artifact comment needs the artifact";
    }
    return draft.path === "" && draft.startLine === 0 && draft.endLine === 0
      ? null
      : "An artifact comment has no path or lines";
  }
  if (draft.side === "general") {
    return draft.path === "" ? null : "A general comment has no path";
  }
  if (draft.path === "") {
    return "The comment needs a file path";
  }
  if (draft.side === "file") {
    return draft.startLine === 0 && draft.endLine === 0 ? null : "A file comment has no lines";
  }
  // Line numbers run downwards. The lower line is endLine.
  if (draft.startLine < 1 || draft.endLine < draft.startLine) {
    return "The line range is not valid";
  }
  return null;
}

// "L12" for one line, "L12-L15" for a range.
export function lineSpan(draft: Pick<Draft, "startLine" | "endLine">): string {
  return draft.startLine === draft.endLine
    ? `L${draft.startLine}`
    : `L${draft.startLine}-L${draft.endLine}`;
}

// Where a note points, in the words used for the copied text and the notes list:
// "src/a.ts:L12-L15", "src/a.ts:L7 (removed)", "src/a.ts (whole file)" or "General".
// The artifact in the words the copied text uses: `Artifact "name" (a1f3c9e)`, or without the
// commit when the artifact has none.
export function artifactLabel(artifact: ArtifactNote): string {
  const name = cleanArtifactName(artifact.name);
  const sha = cleanCommit(artifact.commit);
  const commit = sha === null ? "" : ` (${sha.slice(0, 7)})`;
  return `Artifact "${name}"${commit}`;
}

export function locationOf(
  draft: Pick<Draft, "side" | "path" | "startLine" | "endLine" | "artifact">,
): string {
  if (draft.side === "general") {
    return "General";
  }
  if (draft.side === "artifact" && draft.artifact) {
    return artifactLabel(draft.artifact);
  }
  if (draft.side === "file") {
    return `${draft.path} (whole file)`;
  }
  const removed = draft.side === "deletions" ? " (removed)" : "";
  return `${draft.path}:${lineSpan(draft)}${removed}`;
}
