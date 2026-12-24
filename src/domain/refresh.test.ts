import { describe, expect, it } from "vitest";
import { isRateLimited, RATE_LIMIT_PAUSE_MS, REFRESH_AFTER_MS, shouldRefresh } from "./refresh.ts";

const now = 1_000_000;
const idle = { now, loadedAt: now - REFRESH_AFTER_MS, loading: false, pausedUntil: undefined };

describe("shouldRefresh", () => {
  it("refreshes once a minute has passed since the last successful load", () => {
    expect(shouldRefresh(idle)).toBe(true);
    expect(shouldRefresh({ ...idle, loadedAt: now - REFRESH_AFTER_MS + 1 })).toBe(false);
  });

  it("refreshes when nothing has loaded yet", () => {
    expect(shouldRefresh({ ...idle, loadedAt: undefined })).toBe(true);
  });

  it("never refreshes while a load is running", () => {
    expect(shouldRefresh({ ...idle, loading: true })).toBe(false);
  });

  it("waits out a rate-limit pause, then refreshes again", () => {
    const pausedUntil = now + RATE_LIMIT_PAUSE_MS;
    expect(shouldRefresh({ ...idle, pausedUntil })).toBe(false);
    expect(shouldRefresh({ ...idle, pausedUntil, now: pausedUntil })).toBe(true);
  });
});

describe("isRateLimited", () => {
  it("is true for GitHub's refusal statuses", () => {
    expect(isRateLimited({ status: 403 })).toBe(true);
    expect(isRateLimited({ status: 429 })).toBe(true);
  });

  it("is false for other failures and for non-errors", () => {
    expect(isRateLimited({ status: 500 })).toBe(false);
    expect(isRateLimited(new Error("offline"))).toBe(false);
    expect(isRateLimited(null)).toBe(false);
  });
});
