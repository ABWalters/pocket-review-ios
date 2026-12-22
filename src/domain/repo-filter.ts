import type { RepoCount } from "./pull-page.ts";

// Above this many repos the panel shows a search field.
export const SEARCH_THRESHOLD = 8;

// Most open pull requests first, then by name.
export function byCount(a: RepoCount, b: RepoCount): number {
  return b.count - a.count || a.repo.localeCompare(b.repo);
}

// Splits the repos into the selected ones (pinned on top) and the rest. Both keep the same order.
export function groupRepos(
  repos: readonly RepoCount[],
  selected: readonly string[],
): { selected: RepoCount[]; others: RepoCount[] } {
  const chosen = new Set(selected);
  return {
    selected: repos.filter((item) => chosen.has(item.repo)).sort(byCount),
    others: repos.filter((item) => !chosen.has(item.repo)).sort(byCount),
  };
}

// The repos whose name contains the search text, ignoring case. Selected repos come first.
export function searchRepos(
  repos: readonly RepoCount[],
  selected: readonly string[],
  query: string,
): RepoCount[] {
  const needle = query.trim().toLowerCase();
  const chosen = new Set(selected);
  return repos
    .filter((item) => item.repo.toLowerCase().includes(needle))
    .sort((a, b) => Number(chosen.has(b.repo)) - Number(chosen.has(a.repo)) || byCount(a, b));
}

// The selected repos a token row shows, and how many are left over for "+n more".
export function splitTokens(
  selected: readonly string[],
  limit: number,
): { shown: string[]; more: number } {
  return { shown: selected.slice(0, limit), more: Math.max(0, selected.length - limit) };
}
