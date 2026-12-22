// Bulk collapse for the article's file cards. A command is one tap: collapse all, expand all, or
// collapse the viewed files. The page keeps the last command for the session only; it is not saved
// in the view settings. Each command carries a sequence number, so a repeated tap still applies.
export type CollapseMode = "collapse-all" | "expand-all" | "collapse-viewed";

export interface CollapseCommand {
  readonly mode: CollapseMode;
  readonly seq: number;
}

// The next command after `previous`. The sequence number always rises, so the same tap twice
// still reaches every card.
export function nextCommand(previous: CollapseCommand | null, mode: CollapseMode): CollapseCommand {
  return { mode, seq: (previous?.seq ?? 0) + 1 };
}

// Whether a card is collapsed after a command. "collapse-viewed" closes only viewed cards; an
// unviewed card keeps its current state, so a generated diff that is already closed stays closed.
export function collapsedAfter(current: boolean, mode: CollapseMode, viewed: boolean): boolean {
  switch (mode) {
    case "collapse-all":
      return true;
    case "expand-all":
      return false;
    case "collapse-viewed":
      return viewed ? true : current;
  }
}
