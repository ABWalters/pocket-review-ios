// The parts of GitHub's REST responses the app reads. Field names follow GitHub's JSON.
interface GhUser {
  readonly login: string;
}

export interface GhSearchItem {
  readonly number: number;
  readonly title: string;
  readonly html_url: string;
  readonly updated_at: string;
  readonly user: GhUser | null;
  readonly repository_url: string;
}

export interface GhPull {
  readonly number: number;
  readonly title: string;
  readonly html_url: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly user: GhUser | null;
  readonly draft: boolean;
  readonly body: string | null;
  readonly labels: readonly { readonly name: string }[];
  readonly head: { readonly sha: string; readonly ref: string };
  readonly base: { readonly sha: string; readonly ref: string };
}

export interface GhCheckRun {
  readonly name: string;
  readonly status: string;
  readonly conclusion: string | null;
  readonly html_url: string | null;
  readonly started_at: string | null;
  readonly completed_at: string | null;
}

export interface GhStatus {
  readonly context: string;
  readonly state: string;
  readonly target_url: string | null;
}

export interface GhCommit {
  readonly sha: string;
  readonly commit: {
    readonly message: string;
    readonly author: { readonly name: string | null } | null;
  };
  readonly author: GhUser | null;
}

export interface GhReview {
  readonly user: GhUser | null;
  readonly state: string;
}

export interface GhPullFile {
  readonly filename: string;
  readonly status: string;
  readonly additions: number;
  readonly deletions: number;
  readonly patch?: string;
}

export interface GhArtifact {
  readonly number: number;
  readonly name: string;
  readonly type: string;
  readonly body: string;
  readonly creator: GhUser | null;
  readonly commit_oid: string | null;
  readonly updated_at: string | null;
}
