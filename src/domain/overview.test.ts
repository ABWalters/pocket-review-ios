import { describe, expect, it } from "vitest";
import {
  checkChip,
  checkTally,
  continueLabel,
  durationLabel,
  folderRows,
  readingMinutes,
  topFolderOf,
  type OverviewFile,
} from "./overview.ts";

const file = (
  path: string,
  additions: number,
  deletions: number,
  viewed = false,
): OverviewFile => ({
  path,
  additions,
  deletions,
  viewed,
});

describe("folder rows", () => {
  it("groups files by their first folder, with root files under Top level", () => {
    expect(topFolderOf("src/webhooks/retry.ts")).toBe("src/");
    expect(topFolderOf("README.md")).toBe("");
  });

  it("sums each folder and keeps the order folders first appear in", () => {
    const rows = folderRows([
      file("src/a.ts", 10, 2, true),
      file("test/a.test.ts", 4, 0),
      file("src/b.ts", 3, 1),
      file("CHANGELOG.md", 1, 0, true),
    ]);
    expect(rows).toEqual([
      {
        folder: "src/",
        label: "src/",
        files: 2,
        viewed: 1,
        additions: 13,
        deletions: 3,
      },
      {
        folder: "test/",
        label: "test/",
        files: 1,
        viewed: 0,
        additions: 4,
        deletions: 0,
      },
      {
        folder: "",
        label: "Top level",
        files: 1,
        viewed: 1,
        additions: 1,
        deletions: 0,
      },
    ]);
  });
});

describe("reading time", () => {
  it("counts changed lines at about 50 a minute, rounded up, and at least one minute", () => {
    expect(readingMinutes([file("src/a.ts", 10, 0)])).toBe(1);
    expect(readingMinutes([file("src/a.ts", 90, 10)])).toBe(2);
    expect(readingMinutes([file("src/a.ts", 90, 11)])).toBe(3);
  });

  it("leaves out generated and lock files", () => {
    expect(readingMinutes([file("pnpm-lock.yaml", 900, 300)])).toBe(0);
    expect(readingMinutes([file("src/a.ts", 50, 0), file("pnpm-lock.yaml", 900, 0)])).toBe(1);
  });
});

describe("status labels", () => {
  const check = (state: "pass" | "fail" | "running" | "neutral") => ({
    name: state,
    state,
    url: null,
    seconds: null,
  });

  it("says so when there are no checks", () => {
    expect(checkChip(checkTally([]))).toEqual({ label: "No checks", strong: false });
  });

  it("makes a failing check the strong chip, with the right plural", () => {
    expect(checkChip(checkTally([check("fail"), check("pass")]))).toEqual({
      label: "1 check failing",
      strong: true,
    });
    expect(checkChip(checkTally([check("fail"), check("fail")]))).toEqual({
      label: "2 checks failing",
      strong: true,
    });
  });

  it("reports running, then passed, when nothing fails", () => {
    expect(checkChip(checkTally([check("running"), check("pass")]))).toEqual({
      label: "Checks running",
      strong: false,
    });
    expect(checkChip(checkTally([check("pass"), check("neutral")]))).toEqual({
      label: "Checks passed",
      strong: false,
    });
  });

  it("formats durations, and gives nothing for a run still going", () => {
    expect(durationLabel(41)).toBe("41s");
    expect(durationLabel(192)).toBe("3m 12s");
    expect(durationLabel(null)).toBe("");
  });

  it("starts reading until a file is viewed, then continues", () => {
    expect(continueLabel(0)).toBe("Start reading");
    expect(continueLabel(3)).toBe("Continue reading");
  });
});
