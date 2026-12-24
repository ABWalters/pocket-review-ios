// When the inbox may fetch again on its own (when the app or the screen comes back).

// Background refreshes wait at least this long after the last successful load.
export const REFRESH_AFTER_MS = 60_000;
// After GitHub refuses a request for its rate limit, background refreshes pause this long.
export const RATE_LIMIT_PAUSE_MS = 5 * 60_000;

export interface RefreshState {
  readonly now: number;
  // When the list last loaded successfully. Undefined when it never has.
  readonly loadedAt: number | undefined;
  readonly loading: boolean;
  // Background refreshes stay off until this time, after a rate-limit refusal.
  readonly pausedUntil: number | undefined;
}

// Never while a load runs, never during a rate-limit pause, and otherwise at most once a minute.
export function shouldRefresh(state: RefreshState): boolean {
  if (state.loading) return false;
  if (state.pausedUntil !== undefined && state.now < state.pausedUntil) return false;
  return state.loadedAt === undefined || state.now - state.loadedAt >= REFRESH_AFTER_MS;
}

// GitHub answers 403 or 429 when it refuses a request for its rate limit.
// A 403 can also mean a missing permission; the pause is short, so that is harmless.
export function isRateLimited(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("status" in error)) return false;
  return error.status === 403 || error.status === 429;
}

// Until when a rate-limit refusal holds background loads back, given when each load last failed.
export function pausedUntil(
  ...failures: readonly ({ readonly error: unknown; readonly at: number } | undefined)[]
): number | undefined {
  const refused = failures.flatMap((failed) =>
    failed && isRateLimited(failed.error) ? [failed.at + RATE_LIMIT_PAUSE_MS] : [],
  );
  return refused.length > 0 ? Math.max(...refused) : undefined;
}
