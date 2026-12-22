import { describe, expect, it } from "vitest";
import { groupRepos, searchRepos, splitTokens } from "./repo-filter.ts";

const repos = [
  { repo: "acme/widgets", count: 2 },
  { repo: "acme/tools", count: 5 },
  { repo: "acme/docs", count: 5 },
  { repo: "lab/Sandbox", count: 1 },
];

describe("groupRepos", () => {
  it("pins the selected repos and orders each group by count, then name", () => {
    const groups = groupRepos(repos, ["acme/widgets", "lab/Sandbox"]);
    expect(groups.selected.map((item) => item.repo)).toEqual(["acme/widgets", "lab/Sandbox"]);
    expect(groups.others.map((item) => item.repo)).toEqual(["acme/docs", "acme/tools"]);
  });

  it("puts every repo under others when nothing is selected", () => {
    const groups = groupRepos(repos, []);
    expect(groups.selected).toEqual([]);
    expect(groups.others).toHaveLength(4);
  });
});

describe("searchRepos", () => {
  it("matches any part of the name, ignoring case, and lists selected repos first", () => {
    const found = searchRepos(repos, ["acme/widgets"], "ACME");
    expect(found.map((item) => item.repo)).toEqual(["acme/widgets", "acme/docs", "acme/tools"]);
  });

  it("returns nothing when no name matches", () => {
    expect(searchRepos(repos, [], "zzz")).toEqual([]);
  });
});

describe("splitTokens", () => {
  it("shows up to the limit and counts the rest", () => {
    expect(splitTokens(["a", "b", "c", "d"], 2)).toEqual({ shown: ["a", "b"], more: 2 });
  });

  it("shows every token and no more count when they fit", () => {
    expect(splitTokens(["a"], 3)).toEqual({ shown: ["a"], more: 0 });
  });
});
