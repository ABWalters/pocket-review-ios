// Pure mapping from GitHub's JSON to the app's shapes.
import {
  type ArtifactSummary,
  commitOf,
  isTrustedAuthor,
} from "../domain/artifact.ts";
import {
  toPullRequestId,
  type CheckRun,
  type CommitInfo,
  type PullFile,
  type PullRequestRef,
  type PullRequestSummary,
} from "../domain/pull-request.ts";
import { checkStateOf } from "../domain/review-status.ts";
import type { GhArtifact, GhCheckRun, GhCommit, GhPullFile, GhSearchItem, GhStatus } from "./schema.ts";

export function summaryOf(item: GhSearchItem): PullRequestSummary {
  const repo = item.repository_url.split("/").slice(-2).join("/");
  return {
    id: toPullRequestId({ repo, number: item.number }),
    repo,
    number: item.number,
    title: item.title,
    author: item.user?.login ?? "unknown",
    updatedAt: item.updated_at,
    url: item.html_url,
  };
}

function secondsBetween(start: string | null, end: string | null): number | null {
  if (!start || !end) {
    return null;
  }
  const seconds = (Date.parse(end) - Date.parse(start)) / 1000;
  return Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : null;
}

export function fileOf(file: GhPullFile): PullFile {
  return {
    path: file.filename,
    status: file.status,
    additions: file.additions,
    deletions: file.deletions,
    patch: file.patch ?? null,
  };
}

export function commitInfoOf(commit: GhCommit): CommitInfo {
  return {
    sha: commit.sha,
    subject: (commit.commit.message.split("\n")[0] ?? "").trim(),
    author: commit.author?.login ?? commit.commit.author?.name ?? "unknown",
  };
}

export function checkOfRun(run: GhCheckRun): CheckRun {
  return {
    name: run.name,
    state: checkStateOf(run.status, run.conclusion),
    url: run.html_url,
    seconds: secondsBetween(run.started_at, run.completed_at),
  };
}

export function checkOfStatus(status: GhStatus): CheckRun {
  const state =
    status.state === "success" ? "pass" : status.state === "pending" ? "running" : "fail";
  return { name: status.context, state, url: status.target_url, seconds: null };
}

export interface ArtifactPolicy {
  readonly ref: PullRequestRef;
  readonly head: string;
  readonly viewer: string;
  readonly trusted: readonly string[];
}

// GitHub's artifact type names, mapped to the app's. Other types (links, plans) are not shown.
export function artifactType(type: string): "markdown" | "html" | null {
  return type === "generic" ? "markdown" : type === "embedded_html" ? "html" : null;
}

export function artifactSummaryOf(
  item: GhArtifact,
  type: "markdown" | "html",
  behind: number | null,
  policy: ArtifactPolicy,
): ArtifactSummary {
  const author = item.creator?.login ?? "unknown";
  return {
    number: item.number,
    name: item.name,
    type,
    author,
    bot: author.endsWith("[bot]"),
    trusted: isTrustedAuthor(author, policy.viewer, policy.trusted),
    updatedAt: item.updated_at,
    commit: commitOf(item.commit_oid, policy.head, behind),
    // The API does not return the artifact's page address.
    url: `https://github.com/${policy.ref.repo}/pull/${policy.ref.number}/artifacts/${item.number}`,
  };
}
