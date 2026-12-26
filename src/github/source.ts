// What the app reads from GitHub. The live client and the demo data both implement it, so no
// screen knows which one it talks to. Nothing here writes to GitHub.
import type { ArtifactDocument, ArtifactList } from "../domain/artifact.ts";
import type { PullList } from "../domain/pull-list.ts";
import type { PullRequest, PullRequestRef, PullRequestSummary } from "../domain/pull-request.ts";

export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface GitHubSource {
  // Your login, so your own pull requests can drop the author badge. Empty when GitHub does not say.
  viewer(): Promise<string>;
  // The newest open pull requests you wrote or were asked to review, plus those in the extra
  // repositories: at least `count` of them when there are that many. `repos` filters on GitHub.
  listPulls(extraRepos: readonly string[], repos: readonly string[], count: number): Promise<PullList>;
  // The same list with the next ones added.
  morePulls(list: PullList): Promise<PullList>;
  // Every one of them, for repository counts and search.
  listAllPulls(extraRepos: readonly string[]): Promise<PullRequestSummary[]>;
  // With `held`, files and commits are read again only if the head or base commit changed.
  // Reviews and checks are always read: they change without a new commit.
  getPull(ref: PullRequestRef, held?: PullRequest): Promise<PullRequest>;
  getFileText(ref: PullRequestRef, sha: string, path: string): Promise<string>;
  // Newest first. `available` is false when GitHub does not let this token read artifacts.
  listArtifacts(
    ref: PullRequestRef,
    headSha: string,
    trusted: readonly string[],
  ): Promise<ArtifactList>;
  getArtifact(
    ref: PullRequestRef,
    number: number,
    headSha: string,
    trusted: readonly string[],
  ): Promise<ArtifactDocument>;
}

// A user-facing reason for a failed load. Never includes the token or a response body.
export function describeError(error: unknown): string {
  if (!(error instanceof GitHubError)) {
    return "Something went wrong. Try again.";
  }
  switch (error.status) {
    case 0:
      return "No answer from GitHub. Check your connection.";
    case 401:
      return "GitHub refused the token. Check it in Settings.";
    case 403:
    case 429:
      return "GitHub refused the request: a missing permission or a rate limit. Try again later.";
    case 404:
      return "Not found, or your token cannot see it.";
    default:
      return `GitHub answered HTTP ${error.status}.`;
  }
}
