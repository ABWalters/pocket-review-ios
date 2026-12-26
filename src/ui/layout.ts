// The one place that decides how the pull request screen is shaped. Screens read these answers and
// never compare widths. Every shape renders the same components in the same places: a change of
// shape only changes styles, so a page keeps its scroll, its unsent comment and a voice recording.
// From here the screen has a tablet layout; below it, the phone's single column.
export const TABLET = 700;
// From here the side panel docks beside the page, and can be hidden.
export const DESK = 900;
// From here files, page and comments all show, one column each.
export const WIDE = 1280;
// Below this height in landscape, an on-screen keyboard leaves little room for code.
export const SHORT = 480;

export interface Layout {
  // The phone's single column: tabs, a files sheet and comments as a tab.
  readonly phone: boolean;
  // Tablet portrait, or a narrow landscape: one column, and the side panel slides over the page.
  readonly overlay: boolean;
  // A panel beside the page, from DESK.
  readonly desk: boolean;
  // Three columns, from WIDE.
  readonly wide: boolean;
  // Tablet-size but short: the keyboard has taken most of the height.
  readonly short: boolean;
}

export function layoutFor(width: number, height: number): Layout {
  const tablet = width >= TABLET;
  const desk = width >= DESK;
  return {
    phone: !tablet,
    overlay: tablet && !desk,
    desk,
    wide: width >= WIDE,
    short: tablet && height < SHORT,
  };
}

export type Side = "files" | "comments";

// Where one panel is drawn. `width` is the room it takes beside the page (0 for none). `over` lays
// it on the page's edge instead, so the page does not move. `shown` false keeps it mounted but out
// of sight, so its state survives a switch. `full` covers the whole page (a phone's comments).
export interface Place {
  readonly width: number;
  readonly over: boolean;
  readonly right: boolean;
  readonly full: boolean;
  readonly shown: boolean;
}

export interface Plan {
  readonly files: Place;
  readonly comments: Place;
  // A dimmed page: a tap on it closes the slide-over panel.
  readonly scrim: boolean;
}

export const PANEL_WIDTH = 300;
export const SLIDE_WIDTH = 340;
export const WIDE_FILES = 264;
export const WIDE_COMMENTS = 312;

const NONE: Place = { width: 0, over: true, right: false, full: false, shown: false };

// Which panels are drawn, and where, for a shape and the panel's state. `open` is whether the panel
// is showing at all; `side` is which of its two pages is in front.
export function panelPlan(layout: Layout, open: boolean, side: Side): Plan {
  if (layout.phone) {
    return {
      files: NONE,
      comments: { width: 0, over: true, right: false, full: true, shown: open },
      scrim: false,
    };
  }
  if (layout.wide) {
    return {
      files: { width: WIDE_FILES, over: false, right: false, full: false, shown: true },
      comments: { width: WIDE_COMMENTS, over: false, right: true, full: false, shown: true },
      scrim: false,
    };
  }
  if (layout.desk) {
    // The comments take the files' column, so the page does not move when the side changes.
    return {
      files: { width: open ? PANEL_WIDTH : 0, over: false, right: false, full: false, shown: side === "files" },
      comments: { width: PANEL_WIDTH, over: true, right: false, full: false, shown: open && side === "comments" },
      scrim: false,
    };
  }
  return {
    files: { width: SLIDE_WIDTH, over: true, right: false, full: false, shown: open && side === "files" },
    comments: { width: SLIDE_WIDTH, over: true, right: false, full: false, shown: open && side === "comments" },
    scrim: open,
  };
}
