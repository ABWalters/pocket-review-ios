import { describe, expect, it } from "vitest";
import type { PullFile } from "./pull-request.ts";
import { buildPrompt, MAX_PROMPT_CHARS, symbolsFrom } from "./transcribe-prompt.ts";

const file = (path: string, patch: string | null = null): PullFile => ({
  path,
  status: "modified",
  additions: 1,
  deletions: 0,
  patch,
});

describe("symbolsFrom", () => {
  it("takes declared names from added lines only, once each, in order", () => {
    const patch = [
      "@@ -1,2 +1,4 @@",
      " function kept() {}",
      "+export function retryDelay(attempt: number) {",
      "+const jitterCap = 250;",
      "+class RetryPolicy {}",
      "-function removed() {}",
      "+function retryDelay() {}",
      "+++ b/src/retry.ts",
    ].join("\n");
    expect(symbolsFrom([file("src/retry.ts", patch)])).toEqual([
      "retryDelay",
      "jitterCap",
      "RetryPolicy",
    ]);
  });

  it("skips names too short to be useful and files without a patch", () => {
    const patch = "+const okay = 1;\n+let x = 2;";
    expect(symbolsFrom([file("a.ts", patch), file("b.bin", null)])).toEqual(["okay"]);
  });

  it("stops at 25 names", () => {
    const patch = Array.from({ length: 40 }, (_, i) => `+const name${i} = ${i};`).join("\n");
    expect(symbolsFrom([file("many.ts", patch)])).toHaveLength(25);
  });
});

describe("buildPrompt", () => {
  it("names the changed files and symbols", () => {
    const prompt = buildPrompt([file("src/retry.ts", "+export function backoff() {}")]);
    expect(prompt).toBe("Code review notes. Files: src/retry.ts. Symbols: backoff.");
  });

  it("stays within the length bound and never cuts a name in half", () => {
    const files = Array.from({ length: 200 }, (_, i) => file(`src/module-${i}/handler.ts`));
    const prompt = buildPrompt(files);
    expect(prompt.length).toBeLessThanOrEqual(MAX_PROMPT_CHARS);
    // Every listed name is whole: each one ends with ".ts" right before a comma or a period.
    const listed = prompt.slice(prompt.indexOf("Files: ") + 7).split(". ")[0] ?? "";
    const names = listed.replace(/\.$/, "").split(", ");
    expect(names.length).toBeGreaterThan(1);
    for (const name of names) {
      expect(name).toMatch(/^src\/module-\d+\/handler\.ts\.?$/);
    }
  });

  it("is only the intro when there are no files", () => {
    expect(buildPrompt([])).toBe("Code review notes.");
  });
});
