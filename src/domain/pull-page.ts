// One page of the open pull request list, filtered by repository.
import { PullRequestSummary } from "./pull-request.ts";

export const PAGE_SIZE = 20;

export interface RepoCount { readonly repo: string; readonly count: number }

export interface PullPage {
  readonly items: readonly (PullRequestSummary)[];
  readonly page: number;
  readonly hasMore: boolean;
  // Pull requests that match the repository filter. Equals `open` when no filter is set.
  readonly matching: number;
  // Every open pull request, before any filter.
  readonly open: number;
  // Every repository with an open pull request, most first. Counts ignore the filter, so the
  // filter control can always show what is available.
  readonly repos: readonly (RepoCount)[];
}

// "acme/widgets,acme/tools" becomes two names. Empty pieces are dropped.
export function parseRepoFilter(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "");
}

// Anything that is not a whole number from 1 up reads as the first page.
export function parsePage(raw: string | undefined): number {
  const page = Number(raw ?? "1");
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function repoCounts(pulls: readonly PullRequestSummary[]): RepoCount[] {
  const counts = new Map<string, number>();
  for (const pull of pulls) {
    counts.set(pull.repo, (counts.get(pull.repo) ?? 0) + 1);
  }
  return [...counts]
    .map(([repo, count]) => ({ repo, count }))
    .sort((a, b) => b.count - a.count || a.repo.localeCompare(b.repo));
}

// Newest first, with the id as a tie-break, so pages do not shift between requests.
export function pageOfPulls(
  all: readonly PullRequestSummary[],
  options: { readonly repos: readonly string[]; readonly page: number },
): PullPage {
  const wanted = new Set(options.repos);
  const sorted = [...all].sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id),
  );
  const matching = wanted.size === 0 ? sorted : sorted.filter((pull) => wanted.has(pull.repo));
  const start = (options.page - 1) * PAGE_SIZE;
  return {
    items: matching.slice(start, start + PAGE_SIZE),
    page: options.page,
    hasMore: start + PAGE_SIZE < matching.length,
    matching: matching.length,
    open: all.length,
    repos: repoCounts(all),
  };
}
