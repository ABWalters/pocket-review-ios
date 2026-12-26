import { describe, expect, it } from "vitest";
import { isOwnLogin, repoLabeler, splitTitle } from "./pull-row.ts";

describe("splitTitle", () => {
  it("splits a conventional-commit prefix, scope included, from the words", () => {
    expect(splitTitle("feat(cli): add a dry run flag")).toEqual({
      prefix: "feat(cli): ",
      rest: "add a dry run flag",
    });
  });

  it("accepts the breaking-change mark and a prefix without a scope", () => {
    expect(splitTitle("fix!: stop the loop")).toEqual({ prefix: "fix!: ", rest: "stop the loop" });
  });

  it("leaves titles without a known type whole", () => {
    expect(splitTitle("Try a single page checkout")).toEqual({
      prefix: "",
      rest: "Try a single page checkout",
    });
    expect(splitTitle("Feat: capitalised types are not prefixes")).toEqual({
      prefix: "",
      rest: "Feat: capitalised types are not prefixes",
    });
  });

  it("does not take a prefix that has no words after it", () => {
    expect(splitTitle("chore: ")).toEqual({ prefix: "", rest: "chore: " });
  });
});

describe("repoLabeler", () => {
  it("names a repository without its owner", () => {
    const label = repoLabeler(["acme/tools", "acme/docs"]);
    expect(label("acme/tools")).toBe("tools");
  });

  it("keeps the owner only where two repositories share a name", () => {
    const label = repoLabeler(["acme/tools", "orchard/tools", "acme/docs"]);
    expect(label("acme/tools")).toBe("acme/tools");
    expect(label("orchard/tools")).toBe("orchard/tools");
    expect(label("acme/docs")).toBe("docs");
  });

  it("treats names that differ only in case as one repository", () => {
    const label = repoLabeler(["Acme/Tools", "acme/tools"]);
    expect(label("acme/tools")).toBe("tools");
  });
});

describe("isOwnLogin", () => {
  it("matches your login whatever its case", () => {
    expect(isOwnLogin("Robin-Vale", "robin-vale")).toBe(true);
    expect(isOwnLogin("maya-k", "robin-vale")).toBe(false);
  });

  it("matches nothing while the login is not known", () => {
    expect(isOwnLogin("", "")).toBe(false);
    expect(isOwnLogin("maya-k", "")).toBe(false);
  });
});
