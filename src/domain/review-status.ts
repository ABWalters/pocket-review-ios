// Pure rules that turn GitHub's check runs and reviews into the states the Overview shows.

// pass: green. fail: needs attention. running: not finished. neutral: skipped or informational.
export type CheckState = "pass" | "fail" | "running" | "neutral";

export type ReviewState = "approved" | "changes-requested" | "none";

// GitHub sends a status (queued, in_progress or completed) and, once completed, a conclusion.
export function checkStateOf(status: string, conclusion: string | null): CheckState {
  if (status !== "completed") {
    return "running";
  }
  switch (conclusion) {
    case "success":
      return "pass";
    case "failure":
    case "timed_out":
    case "cancelled":
    case "action_required":
      return "fail";
    default:
      // neutral, skipped and stale runs, or a completed run with no conclusion.
      return "neutral";
  }
}

const RANK: Record<CheckState, number> = { fail: 0, running: 1, pass: 2, neutral: 3 };

// Failing checks first, then running, passing and neutral. Within a group, GitHub's order stays.
export function sortChecks<T extends { readonly state: CheckState }>(checks: readonly T[]): T[] {
  return [...checks].sort((a, b) => RANK[a.state] - RANK[b.state]);
}

export interface ReviewEvent {
  readonly user: string;
  // GitHub's review state, for example APPROVED, CHANGES_REQUESTED, COMMENTED or DISMISSED.
  readonly state: string;
}

// Each reviewer counts by their latest decision, in the order given (oldest first). A comment
// does not change a decision; a dismissed review no longer counts. Any open objection wins over
// an approval, as on GitHub.
export function reviewStateOf(reviews: readonly ReviewEvent[]): ReviewState {
  const latest = new Map<string, string>();
  for (const review of reviews) {
    if (review.state === "APPROVED" || review.state === "CHANGES_REQUESTED") {
      latest.set(review.user, review.state);
    } else if (review.state === "DISMISSED") {
      latest.delete(review.user);
    }
  }
  const states = [...latest.values()];
  if (states.includes("CHANGES_REQUESTED")) {
    return "changes-requested";
  }
  return states.includes("APPROVED") ? "approved" : "none";
}
