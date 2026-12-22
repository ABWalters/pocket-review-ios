import { describe, expect, it } from "vitest";
import { checkStateOf, reviewStateOf, sortChecks } from "./review-status.ts";

describe("check run states", () => {
  it("reads a run that has not finished as running, whatever its conclusion says", () => {
    expect(checkStateOf("queued", null)).toBe("running");
    expect(checkStateOf("in_progress", null)).toBe("running");
  });

  it("maps finished conclusions to pass, fail or neutral", () => {
    expect(checkStateOf("completed", "success")).toBe("pass");
    for (const conclusion of ["failure", "timed_out", "cancelled", "action_required"]) {
      expect(checkStateOf("completed", conclusion)).toBe("fail");
    }
    for (const conclusion of ["neutral", "skipped", "stale", null]) {
      expect(checkStateOf("completed", conclusion)).toBe("neutral");
    }
  });

  it("puts failing checks first, then running, then passing and neutral ones", () => {
    const checks = [
      { name: "lint", state: "pass" as const },
      { name: "docs", state: "neutral" as const },
      { name: "deploy", state: "running" as const },
      { name: "integration", state: "fail" as const },
      { name: "unit", state: "pass" as const },
    ];
    expect(sortChecks(checks).map((check) => check.name)).toEqual([
      "integration",
      "deploy",
      "lint",
      "unit",
      "docs",
    ]);
  });

  it("does not change the list it is given", () => {
    const checks = [
      { name: "b", state: "pass" as const },
      { name: "a", state: "fail" as const },
    ];
    sortChecks(checks);
    expect(checks.map((check) => check.name)).toEqual(["b", "a"]);
  });
});

describe("review state", () => {
  it("is none when nobody has approved or asked for changes", () => {
    expect(reviewStateOf([])).toBe("none");
    expect(reviewStateOf([{ user: "maya", state: "COMMENTED" }])).toBe("none");
  });

  it("is approved when the latest decision of every reviewer is an approval", () => {
    expect(
      reviewStateOf([
        { user: "maya", state: "CHANGES_REQUESTED" },
        { user: "maya", state: "APPROVED" },
      ]),
    ).toBe("approved");
  });

  it("is changes requested while any reviewer's latest decision asks for changes", () => {
    expect(
      reviewStateOf([
        { user: "sam", state: "APPROVED" },
        { user: "maya", state: "CHANGES_REQUESTED" },
        { user: "maya", state: "COMMENTED" },
      ]),
    ).toBe("changes-requested");
  });

  it("ignores a comment after an approval", () => {
    expect(
      reviewStateOf([
        { user: "sam", state: "APPROVED" },
        { user: "sam", state: "COMMENTED" },
      ]),
    ).toBe("approved");
  });

  it("drops a dismissed review, so an earlier approval no longer counts", () => {
    expect(
      reviewStateOf([
        { user: "sam", state: "APPROVED" },
        { user: "sam", state: "DISMISSED" },
      ]),
    ).toBe("none");
  });
});
