import { expect, it } from "vitest";
import { parsePullRequestId, toPullRequestId } from "./pull-request.ts";

it("round-trips a pull request id through its URL form", () => {
  const id = toPullRequestId({ repo: "acme/widgets", number: 12 });
  expect(id).toBe("acme~widgets~12");
  expect(parsePullRequestId(id)).toEqual({ repo: "acme/widgets", number: 12 });
});

it("rejects ids that are not owner, repo and number", () => {
  for (const bad of ["acme~widgets", "acme~widgets~x", "acme~~12", "acme~widgets~12~3", ""]) {
    expect(parsePullRequestId(bad)).toBeNull();
  }
});
