import { expect, test } from "vitest";
import { createSearch, type SearchApi, type Verdict } from "./search.ts";
import { GitHubError } from "./source.ts";

const item = (number: number) => ({
  number,
  title: `Pull ${number}`,
  html_url: "",
  updated_at: "2026-01-01T00:00:00Z",
  user: { login: "a" },
  repository_url: "https://api.github.com/repos/o/r",
});
const node = (number: number) => ({
  number,
  title: `Pull ${number}`,
  url: "",
  updatedAt: "2026-01-01T00:00:00Z",
  author: { login: "dependabot", __typename: "Bot" },
  repository: { nameWithOwner: "o/r" },
});
const answer = (count: number, numbers: number[]) => ({
  data: {
    s0: {
      issueCount: count,
      pageInfo: { hasNextPage: false, endCursor: null },
      nodes: numbers.map(node),
    },
  },
});

// GitHub with `count` results in REST, answering GraphQL as given.
function github(count: number, graphql: () => unknown) {
  let saved: Verdict | undefined;
  const calls: string[] = [];
  const api: SearchApi = {
    graphql: async () => (calls.push("graphql"), graphql()),
    rest: async (_q, page, size) => {
      calls.push(`rest ${page}x${size}`);
      return { total_count: count, items: [item(1), item(2)].slice(0, Math.min(size, count)) };
    },
    memory: { read: () => saved, write: (verdict) => void (saved = verdict) },
  };
  return { fetch: createSearch(api, () => 1000), calls, verdict: () => saved };
}

const first = [{ query: "is:pr", cursor: null, size: 20 }];

test("uses GraphQL once its count agrees with REST", async () => {
  const hub = github(2, () => answer(2, [1, 2]));
  const [page] = await hub.fetch(first);
  expect(page!.items.map((pull) => pull.author)).toEqual(["dependabot[bot]", "dependabot[bot]"]);
  expect(hub.verdict()).toEqual({ rest: false, at: 1000 });
  hub.calls.length = 0;
  await hub.fetch(first);
  expect(hub.calls).toEqual(["graphql"]);
});

test.each([
  ["counts fewer than REST", () => answer(1, [1])],
  ["hides rows it counted", () => answer(2, [1])],
  ["refuses the token", () => ({ errors: [{ type: "FORBIDDEN" }] })],
])("moves to REST with small pages when GraphQL %s", async (_name, graphql) => {
  const hub = github(2, graphql);
  const [page] = await hub.fetch(first);
  expect(page!.items.map((pull) => pull.number)).toEqual([1, 2]);
  expect(hub.verdict()?.rest).toBe(true);
  hub.calls.length = 0;
  await hub.fetch(first);
  expect(hub.calls).toEqual(["rest 1x20"]);
});

test("a short refusal is not remembered, and a rate limit or a bad token is an error", async () => {
  const blocked = github(2, () => {
    throw new GitHubError(403, "no");
  });
  expect((await blocked.fetch(first))[0]!.items).toHaveLength(2);
  expect(blocked.verdict()).toBeUndefined();
  const limited = github(2, () => ({ errors: [{ type: "RATE_LIMITED" }] }));
  await expect(limited.fetch(first)).rejects.toMatchObject({ status: 429 });
  const bad = github(2, () => {
    throw new GitHubError(401, "no");
  });
  await expect(bad.fetch(first)).rejects.toMatchObject({ status: 401 });
});
