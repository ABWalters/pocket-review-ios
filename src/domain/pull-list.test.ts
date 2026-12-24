import { expect, test } from "vitest";
import { fillList, hasMore, queriesFor, startList, type PageRequest } from "./pull-list.ts";
import type { PullRequestSummary } from "./pull-request.ts";

const pull = (n: number): PullRequestSummary => ({
  id: `o~r~${n}`,
  repo: "o/r",
  number: n,
  title: `Pull ${n}`,
  author: "a",
  updatedAt: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(),
  url: "",
});

// Searches over fixed results, paged by offset as GitHub does.
function searches(results: Record<string, number[]>) {
  const rounds: PageRequest[][] = [];
  const fetch = async (requests: readonly PageRequest[]) => {
    rounds.push([...requests]);
    return requests.map(({ query, cursor, size }) => {
      const at = Number(cursor ?? 0);
      const all = results[query]!;
      return {
        items: all.slice(at, at + size).map(pull),
        cursor: at + size < all.length ? String(at + size) : null,
      };
    });
  };
  return { fetch, rounds };
}

const numbers = (items: readonly PullRequestSummary[]) => items.map((item) => item.number);

test("merges searches by update time, page after page, without repeats", async () => {
  const { fetch, rounds } = searches({ mine: [50, 40, 30, 20, 10], asked: [45, 40, 5, 4, 3] });
  let list = await fillList(startList(["mine", "asked"]), 2, 2, fetch);
  expect(numbers(list.items)).toEqual([50, 45]);
  expect(rounds[0]).toHaveLength(2);
  list = await fillList(list, 6, 2, fetch);
  expect(numbers(list.items)).toEqual([50, 45, 40, 30, 20, 10]);
  list = await fillList(list, 100, 2, fetch);
  expect(numbers(list.items)).toEqual([50, 45, 40, 30, 20, 10, 5, 4, 3]);
  expect(hasMore(list)).toBe(false);
});

test("does not list a result before every search has been read past it", async () => {
  // All of "asked" is older than the second page of "mine".
  const { fetch } = searches({ mine: [90, 80, 70, 60], asked: [65, 1] });
  const list = await fillList(startList(["mine", "asked"]), 4, 2, fetch);
  expect(numbers(list.items)).toEqual([90, 80, 70, 65]);
});

test("filters on GitHub's side, keeping all of an extra repository", () => {
  expect(queriesFor(["o/extra"], [])).toEqual([
    "is:pr is:open author:@me",
    "is:pr is:open review-requested:@me",
    "is:pr is:open repo:o/extra",
  ]);
  expect(queriesFor(["o/extra"], ["o/a", "o/b", "O/Extra"])).toEqual([
    "is:pr is:open author:@me (repo:o/a OR repo:o/b)",
    "is:pr is:open review-requested:@me (repo:o/a OR repo:o/b)",
    "is:pr is:open repo:O/Extra",
  ]);
  // GitHub allows five operators, so seven repositories take two searches each.
  const seven = [1, 2, 3, 4, 5, 6, 7].map((n) => `o/r${n}`);
  expect(queriesFor([], seven)).toHaveLength(4);
});
