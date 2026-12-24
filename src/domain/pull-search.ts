// Matches pull requests against the search box. Every term must match.
import type { PullRequestSummary } from "./pull-request.ts";

// Splits the search box into lowercase terms. A leading "#" is dropped, so "#12" becomes "12".
export function parseSearch(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .map((term) => term.replace(/^#/, ""))
    .filter((term) => term !== "");
}

// A digit term matches a pull request whose number contains the digits, or whose title does.
// A word term matches the title, repository, author or description, ignoring case.
// `description` is undefined when it is not loaded; then only the other fields are searched.
export function matchesSearch(
  pull: PullRequestSummary,
  terms: readonly string[],
  description?: string | null,
): boolean {
  const title = pull.title.toLowerCase();
  const words = [title, pull.repo.toLowerCase(), pull.author.toLowerCase(), (description ?? "").toLowerCase()];
  return terms.every((term) =>
    /^\d+$/.test(term)
      ? String(pull.number).includes(term) || title.includes(term)
      : words.some((word) => word.includes(term)),
  );
}
