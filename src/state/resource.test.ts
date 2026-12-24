import { describe, expect, it } from "vitest";
import { pauseReloads, reloadsPausedUntil } from "./resource.ts";

describe("reload pauses", () => {
  it("keep a pause for one source and key, whoever reads it later", () => {
    const source = {};
    pauseReloads(source, "list:", 5_000);
    expect(reloadsPausedUntil(source, "list:")).toBe(5_000);
    expect(reloadsPausedUntil(source, "list:acme/x")).toBeUndefined();
    expect(reloadsPausedUntil({}, "list:")).toBeUndefined();
  });
});
