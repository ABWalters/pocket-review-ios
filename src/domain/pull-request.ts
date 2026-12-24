// Pull request shapes as the app shows them. They are built from GitHub data.
import type { CheckState, ReviewState } from "./review-status.ts";

// A pull request id in URLs and API paths. GitHub names cannot contain "~", so it is a safe
// separator: "owner~repo~12" stands for repository "owner/repo", pull request number 12.
const ID_SEPARATOR = "~";

export interface PullRequestRef {
  readonly repo: string;
  readonly number: number;
}

export function toPullRequestId(ref: PullRequestRef): string {
  return [ref.repo.replace("/", ID_SEPARATOR), String(ref.number)].join(ID_SEPARATOR);
}

// Returns null for anything that is not a well-formed id, so callers can answer 400 or 404.
export function parsePullRequestId(id: string): PullRequestRef | null {
  const parts = id.split(ID_SEPARATOR);
  if (parts.length !== 3) {
    return null;
  }
  const [owner, name, digits] = parts;
  const number = Number(digits);
  if (!owner || !name || !/^\d+$/.test(digits ?? "") || !Number.isSafeInteger(number)) {
    return null;
  }
  return { repo: `${owner}/${name}`, number };
}

export interface PullFile {
  readonly path: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  // Null when GitHub gives no text patch, for example for binary files or very large diffs.
  readonly patch: string | null;
}

export interface PullRequestSummary {
  readonly id: string;
  readonly repo: string;
  readonly number: number;
  readonly title: string;
  readonly author: string;
  readonly updatedAt: string;
  readonly url: string;
}

// One check run on the head commit: a CI job, a deploy or another app's check.
export interface CheckRun {
  readonly name: string;
  readonly state: CheckState;
  // The run's page on GitHub, where its log is. Null when GitHub gives no link.
  readonly url: string | null;
  // Seconds from start to finish. Null while the run is going, or when GitHub gives no times.
  readonly seconds: number | null;
}

export interface CommitInfo {
  readonly sha: string;
  // The first line of the commit message.
  readonly subject: string;
  readonly author: string;
}

export interface PullRequest extends PullRequestSummary {
  readonly createdAt: string;
  readonly headSha: string;
  readonly headRef: string;
  readonly baseRef: string;
  // The base commit the patches were made against. Not set in the demo.
  readonly baseSha?: string;
  readonly draft: boolean;
  // The description as GitHub gives it. Null when the author left it empty.
  readonly body: string | null;
  readonly labels: readonly string[];
  readonly reviewState: ReviewState;
  // Check runs on the head commit, failing first.
  readonly checks: readonly CheckRun[];
  // True when the token may read neither check runs nor commit statuses.
  readonly checksUnavailable?: boolean;
  // Commits in the pull request, newest first. The head commit is the first one.
  readonly commits: readonly CommitInfo[];
  readonly files: readonly PullFile[];
}
