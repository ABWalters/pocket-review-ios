// The open pull request list, merged from several searches that are each sorted newest first.
import type { PullRequestSummary } from "./pull-request.ts";

// Pull request searches the list is built from, by what they ask GitHub for.
export interface Stream {
  readonly query: string;
  // Results read from GitHub but not yet listed.
  readonly buffer: readonly PullRequestSummary[];
  // Where the next page starts. Null before the first page.
  readonly cursor: string | null;
  readonly done: boolean;
}

// What is listed so far, and enough to list more. It is plain data, so it can be saved.
export interface PullList {
  readonly items: readonly PullRequestSummary[];
  readonly streams: readonly Stream[];
}

export interface PageRequest {
  readonly query: string;
  readonly cursor: string | null;
  readonly size: number;
}

export interface Page {
  readonly items: readonly PullRequestSummary[];
  // Null when this was the last page.
  readonly cursor: string | null;
}

// Answers every request in one round trip where it can, in the same order.
export type FetchPages = (requests: readonly PageRequest[]) => Promise<readonly Page[]>;

// Newest first, with the id as a tie-break.
export function newerFirst(a: PullRequestSummary, b: PullRequestSummary): number {
  return Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || a.id.localeCompare(b.id);
}

// Repeats of `repos` in one query are joined with OR; GitHub allows five operators in a query.
const REPOS_PER_QUERY = 6;
const BASE = "is:pr is:open";

function chunks(repos: readonly string[]): string[] {
  const groups: string[] = [];
  for (let at = 0; at < repos.length; at += REPOS_PER_QUERY) {
    const group = repos.slice(at, at + REPOS_PER_QUERY).map((repo) => `repo:${repo}`);
    groups.push(group.length > 1 ? `(${group.join(" OR ")})` : group[0]!);
  }
  return groups;
}

// Pull requests you wrote or were asked to review, plus all those in the extra repositories.
// `repos` narrows the list on GitHub's side; empty means every repository.
export function queriesFor(extraRepos: readonly string[], repos: readonly string[]): string[] {
  const extra = new Set(extraRepos.map((repo) => repo.toLowerCase()));
  const isExtra = (repo: string) => extra.has(repo.toLowerCase());
  const whole = repos.length > 0 ? repos.filter(isExtra) : extraRepos;
  const mine = repos.filter((repo) => !isExtra(repo));
  const scopes = repos.length === 0 ? [""] : chunks(mine).map((group) => ` ${group}`);
  return [
    ...scopes.flatMap((scope) => [
      `${BASE} author:@me${scope}`,
      `${BASE} review-requested:@me${scope}`,
    ]),
    ...chunks(whole).map((group) => `${BASE} ${group}`),
  ];
}

// Lists up to `count` pull requests in order. A search is read further only when its buffered
// results run out, and all that ran out are read together.
export async function fillList(
  list: PullList,
  count: number,
  size: number,
  fetchPages: FetchPages,
): Promise<PullList> {
  const items = [...list.items];
  const listed = new Set(items.map((item) => item.id));
  const unlisted = (pulls: readonly PullRequestSummary[]) =>
    pulls.filter((pull) => !listed.has(pull.id));
  let streams = list.streams.map((stream) => ({ ...stream, buffer: unlisted(stream.buffer) }));
  while (items.length < count) {
    const empty = streams.filter((stream) => stream.buffer.length === 0 && !stream.done);
    if (empty.length > 0) {
      const pages = await fetchPages(
        empty.map(({ query, cursor }) => ({ query, cursor, size })),
      );
      streams = streams.map((stream) => {
        const page = pages[empty.indexOf(stream)];
        if (!page) return stream;
        return {
          query: stream.query,
          buffer: unlisted(page.items),
          cursor: page.cursor,
          done: page.cursor === null,
        };
      });
      continue;
    }
    const heads = streams.flatMap((stream) => stream.buffer.slice(0, 1)).sort(newerFirst);
    const next = heads[0];
    if (!next) break;
    listed.add(next.id);
    items.push(next);
    streams = streams.map((stream) => ({ ...stream, buffer: unlisted(stream.buffer) }));
  }
  return { items, streams };
}

export function startList(queries: readonly string[]): PullList {
  return { items: [], streams: queries.map((query) => ({ query, buffer: [], cursor: null, done: false })) };
}

export function hasMore(list: PullList): boolean {
  return list.streams.some((stream) => !stream.done || stream.buffer.length > 0);
}
