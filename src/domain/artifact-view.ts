// What the artifact screens say, as plain values, so the wording and the rules can be tested without
// rendering. Components turn these into markup.
import type { ArtifactCommit, ArtifactSummary } from "./artifact.ts";

// The commit line: where the artifact's commit stands against the head.
// "muted" is quiet; "warn" is the one warning the app shows for an older commit.
export interface CommitLine {
  readonly tone: "muted" | "warn";
  readonly text: string;
  readonly sha: string | null;
}

export function commitLineOf(commit: ArtifactCommit | null): CommitLine {
  if (commit === null) {
    return { tone: "muted", text: "Not tied to a commit", sha: null };
  }
  const sha = commit.sha.slice(0, 7);
  if (commit.state === "head") {
    return { tone: "muted", text: `${sha} · head`, sha };
  }
  const behind = commit.behind === null ? "" : ` (${commit.behind} behind head)`;
  return { tone: "warn", text: `Describes an older commit, ${sha}${behind}`, sha };
}

// The type chip's word. The app shows Markdown and HTML only.
export function typeLabel(type: ArtifactSummary["type"]): string {
  return type === "html" ? "HTML" : "Markdown";
}

// The author's icon: a bot for a "[bot]" login, a person otherwise.
export function authorKind(artifact: Pick<ArtifactSummary, "bot">): "bot" | "person" {
  return artifact.bot ? "bot" : "person";
}

// The accessible name of a list row: the name, the type and the author, in one line.
export function artifactLabelFor(artifact: ArtifactSummary): string {
  return `${artifact.name}, ${typeLabel(artifact.type)}, by ${artifact.author}`;
}
