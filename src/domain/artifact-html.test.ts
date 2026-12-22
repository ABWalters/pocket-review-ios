import { describe, expect, it } from "vitest";
import { SANDBOX_CSP, sandboxDocument } from "./artifact-html.ts";
import { artifactNoteDraft } from "./artifact-note.ts";
import { draftProblem } from "./draft.ts";

const META = `<meta http-equiv="Content-Security-Policy" content="${SANDBOX_CSP}">`;

describe("the sandboxed page", () => {
  it("puts the policy after the doctype, so standards mode stays on", () => {
    const out = sandboxDocument("<!doctype html><html><head></head></html>");
    expect(out.startsWith("<!doctype html>" + META)).toBe(true);
  });

  it("puts the policy first when the page has no doctype", () => {
    expect(sandboxDocument("<h1>Hi</h1>")).toBe(`${META}<h1>Hi</h1>`);
  });

  it("blocks the network and nested frames, and allows only inline script and style", () => {
    expect(SANDBOX_CSP).toContain("default-src 'none'");
    expect(SANDBOX_CSP).toContain("frame-src 'none'");
    expect(SANDBOX_CSP).toContain("base-uri 'none'");
    expect(SANDBOX_CSP).toContain("form-action 'none'");
    expect(SANDBOX_CSP).not.toContain("connect-src");
    expect(SANDBOX_CSP).not.toContain("*");
  });
});

describe("the note an artifact reader sends", () => {
  const commit = { sha: "a1f3c9e".padEnd(40, "0"), state: "head" as const, behind: 0 };

  it("names the artifact, its commit and the quoted text, and is a valid note", () => {
    const draft = artifactNoteDraft({
      headSha: commit.sha,
      name: "Copilot review summary",
      commit,
      quote: "A 410 response is retried.",
      body: "Agree. Stop on 410.",
      kind: "change",
    });
    expect(draft).toMatchObject({
      side: "artifact",
      path: "",
      startLine: 0,
      endLine: 0,
      quotedLines: "A 410 response is retried.",
      artifact: { name: "Copilot review summary", commit: commit.sha },
    });
    expect(draftProblem(draft)).toBeNull();
  });

  it("allows an artifact with no commit", () => {
    const draft = artifactNoteDraft({
      headSha: commit.sha,
      name: "Release notes draft",
      commit: null,
      quote: "",
      body: "Looks right.",
      kind: "ask",
    });
    expect(draft.artifact).toEqual({ name: "Release notes draft", commit: null });
    expect(draftProblem(draft)).toBeNull();
  });
});
