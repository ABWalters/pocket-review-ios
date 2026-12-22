// Builds the note an artifact reader sends. A note on an artifact is not a line note: it names the
// artifact and its commit, and it may quote text the reader selected. Pure, so tests can call it.
import type { ArtifactCommit } from "./artifact.ts";
import type { CreateDraft, DraftKind } from "./draft.ts";

export function artifactNoteDraft({
  headSha,
  name,
  commit,
  quote,
  body,
  kind,
}: {
  readonly headSha: string;
  readonly name: string;
  readonly commit: ArtifactCommit | null;
  // The selected text, or "" for a note on the whole artifact.
  readonly quote: string;
  readonly body: string;
  readonly kind: DraftKind;
}): CreateDraft {
  return {
    headSha,
    path: "",
    side: "artifact",
    startLine: 0,
    endLine: 0,
    quotedLines: quote,
    body,
    kind,
    artifact: { name, commit: commit?.sha ?? null },
  };
}
