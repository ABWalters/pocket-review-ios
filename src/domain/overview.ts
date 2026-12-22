// The facts the Overview shows, worked out from the pull request. Pure, so the rules are tested
// without rendering. Keep this file free of DOM code.
import type { CheckRun, PullRequest } from "./pull-request.ts";
import { readingKind } from "./reading-order.ts";

// About how many changed lines a reader gets through in a minute. A rough guide, not a measure.
export const LINES_PER_MINUTE = 50;

export interface OverviewFile {
  readonly path: string;
  readonly additions: number;
  readonly deletions: number;
  readonly viewed: boolean;
}

// The first folder of a path, with a trailing slash: "src/a.ts" -> "src/". Root files get "".
export function topFolderOf(path: string): string {
  const slash = path.indexOf("/");
  return slash === -1 ? "" : `${path.slice(0, slash)}/`;
}

export interface FolderRow {
  readonly folder: string;
  readonly label: string;
  readonly files: number;
  readonly viewed: number;
  readonly additions: number;
  readonly deletions: number;
}

// One row per top folder, in the order the folders first appear (the files are in reading order).
export function folderRows(files: readonly OverviewFile[]): FolderRow[] {
  const rows = new Map<string, FolderRow>();
  for (const file of files) {
    const folder = topFolderOf(file.path);
    const row = rows.get(folder) ?? {
      folder,
      label: folder === "" ? "Top level" : folder,
      files: 0,
      viewed: 0,
      additions: 0,
      deletions: 0,
    };
    rows.set(folder, {
      ...row,
      files: row.files + 1,
      viewed: row.viewed + (file.viewed ? 1 : 0),
      additions: row.additions + file.additions,
      deletions: row.deletions + file.deletions,
    });
  }
  return [...rows.values()];
}

// Generated and lock files are not read line by line, so they do not count towards the time.
export function readingMinutes(files: readonly OverviewFile[]): number {
  const lines = files
    .filter((file) => readingKind(file.path) !== "generated")
    .reduce((total, file) => total + file.additions + file.deletions, 0);
  return lines === 0 ? 0 : Math.max(1, Math.ceil(lines / LINES_PER_MINUTE));
}

// The "Continue reading" label; nothing viewed yet says "Start reading".
export function continueLabel(viewed: number): "Start reading" | "Continue reading" {
  return viewed === 0 ? "Start reading" : "Continue reading";
}

export interface CheckTally {
  readonly total: number;
  readonly passing: number;
  readonly failing: number;
  readonly running: number;
}

export function checkTally(checks: readonly CheckRun[]): CheckTally {
  const count = (state: CheckRun["state"]) =>
    checks.filter((check) => check.state === state).length;
  return {
    total: checks.length,
    passing: count("pass"),
    failing: count("fail"),
    running: count("running"),
  };
}

// The status chip for checks. A failing check is the one that stands out, so it is the strong one.
export function checkChip(tally: CheckTally): { label: string; strong: boolean } {
  if (tally.total === 0) {
    return { label: "No checks", strong: false };
  }
  if (tally.failing > 0) {
    const word = tally.failing === 1 ? "check" : "checks";
    return { label: `${tally.failing} ${word} failing`, strong: true };
  }
  if (tally.running > 0) {
    return { label: "Checks running", strong: false };
  }
  return { label: "Checks passed", strong: false };
}

// "3m 12s", "41s". Null (a run still going, or no times) has no label.
export function durationLabel(seconds: number | null): string {
  if (seconds === null) {
    return "";
  }
  const minutes = Math.floor(seconds / 60);
  return minutes === 0 ? `${seconds}s` : `${minutes}m ${seconds % 60}s`;
}

export function reviewChip(state: PullRequest["reviewState"]): string {
  switch (state) {
    case "approved":
      return "Approved";
    case "changes-requested":
      return "Changes requested";
    case "none":
      return "No review yet";
  }
}
