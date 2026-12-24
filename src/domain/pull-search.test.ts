import { describe, expect, it } from "vitest";
import { pageOfPulls, PAGE_SIZE } from "./pull-page.ts";
import type { PullRequestSummary } from "./pull-request.ts";
import { matchesSearch, parseSearch } from "./pull-search.ts";

function pull(number: number, fields: Partial<PullRequestSummary> = {}): PullRequestSummary {
  return {
    id: `acme~widgets~${number}`,
    repo: "acme/widgets",
    number,
    title: "Plain change",
    author: "sam",
    updatedAt: `2026-01-${String(20 - (number % 20)).padStart(2, "0")}T00:00:00Z`,
    url: `https://github.com/acme/widgets/pull/${number}`,
    ...fields,
  };
}

describe("parseSearch", () => {
  it("lowercases, splits on spaces and drops a leading #", () => {
    expect(parseSearch("  Retry  #12 ")).toEqual(["retry", "12"]);
  });

  it("returns no terms for blank text or a lone #", () => {
    expect(parseSearch("   ")).toEqual([]);
    expect(parseSearch("#")).toEqual([]);
  });
});

describe("matchesSearch", () => {
  const target = pull(42, { title: "Retry webhooks", repo: "acme/Tools", author: "Lee" });

  it("matches words in the title, repository or author, ignoring case", () => {
    expect(matchesSearch(target, ["retry"], undefined)).toBe(true);
    expect(matchesSearch(target, ["tools"], undefined)).toBe(true);
    expect(matchesSearch(target, ["lee"], undefined)).toBe(true);
    expect(matchesSearch(target, ["missing"], undefined)).toBe(false);
  });

  it("matches a number by the digits it contains, with or without #", () => {
    expect(matchesSearch(target, ["42"], undefined)).toBe(true);
    expect(matchesSearch(target, ["4"], undefined)).toBe(true);
    expect(matchesSearch(target, ["7"], undefined)).toBe(false);
  });

  it("matches digits that appear in the title", () => {
    const titled = pull(7, { title: "Bump to 2.12 and retry" });
    expect(matchesSearch(titled, ["12"], undefined)).toBe(true);
  });

  it("searches the description only when it is loaded", () => {
    expect(matchesSearch(target, ["cache"], undefined)).toBe(false);
    expect(matchesSearch(target, ["cache"], "Adds a cache layer")).toBe(true);
    expect(matchesSearch(target, ["cache"], null)).toBe(false);
  });

  it("requires every term to match", () => {
    expect(matchesSearch(target, ["retry", "lee"], undefined)).toBe(true);
    expect(matchesSearch(target, ["retry", "sam"], undefined)).toBe(false);
  });

  it("matches everything when there are no terms", () => {
    expect(matchesSearch(target, [], undefined)).toBe(true);
  });
});

describe("pageOfPulls with a search", () => {
  const all = [
    pull(1, { title: "Add login" }),
    pull(2, { title: "Fix login bug", repo: "acme/tools" }),
    pull(3, { title: "Docs" }),
  ];

  it("counts matches while keeping the open total and repository counts unfiltered", () => {
    const page = pageOfPulls(all, { repos: [], page: 1, search: "login" });
    expect(page.matching).toBe(2);
    expect(page.open).toBe(3);
    expect(page.repos.map((item) => item.repo)).toEqual(["acme/widgets", "acme/tools"]);
  });

  it("applies the repository filter and the search together", () => {
    const page = pageOfPulls(all, { repos: ["acme/tools"], page: 1, search: "login" });
    expect(page.items.map((item) => item.number)).toEqual([2]);
    expect(page.matching).toBe(1);
  });

  it("pages only the matches", () => {
    // 50 pull requests, half titled "odd": 25 matches, more than one page of 20.
    const many = Array.from({ length: 50 }, (_, i) => pull(i + 1, { title: i % 2 ? "odd" : "even" }));
    const first = pageOfPulls(many, { repos: [], page: 1, search: "odd" });
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.hasMore).toBe(true);
    expect(first.matching).toBe(25);
  });

  it("uses a loaded description when one is given", () => {
    const page = pageOfPulls(all, {
      repos: [],
      page: 1,
      search: "cache",
      descriptionOf: (id) => (id === "acme~widgets~3" ? "Adds a cache" : undefined),
    });
    expect(page.items.map((item) => item.number)).toEqual([3]);
  });
});
