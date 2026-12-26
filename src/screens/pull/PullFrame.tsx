// The frame of one pull request. Every shape renders the same parts in the same order: the desk
// header (only on a desk), the body of files, page and comments, the phone or tablet chrome laid
// over the page, and the sheets. A change of shape only restyles them, as layout.ts decides, so a
// page, its scroll position, a draft and a recording are never rebuilt.
import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { type Place, type Plan } from "../../ui/layout.ts";
import { shadow } from "../../ui/shadow.ts";
import { Live } from "../../ui/live.tsx";
import { c } from "../../ui/theme.ts";

export interface Edge {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
}

export function PullFrame({
  plan,
  coverTop,
  edge,
  top,
  files,
  page,
  comments,
  chrome,
  floats,
  live,
}: {
  plan: Plan;
  // Where a laid-over panel starts: below the phone's top row, or at the body's top on a desk.
  coverTop: number;
  edge: Edge;
  top: ReactNode;
  files: ReactNode;
  page: ReactNode;
  comments: ReactNode;
  chrome: ReactNode;
  floats: ReactNode;
  // Whether the page and the comments are on show; a hidden one stops a recording.
  live: { page: boolean; comments: boolean };
}) {
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {top}
      <View style={{ flex: 1, flexDirection: "row", minHeight: 0, paddingLeft: edge.left, paddingRight: edge.right, paddingBottom: edge.bottom }}>
        <Panel place={plan.files} coverTop={coverTop}>{files}</Panel>
        <View style={{ flex: 1, minWidth: 0 }}><Live on={live.page}>{page}</Live></View>
        <Panel place={plan.comments} coverTop={coverTop}><Live on={live.comments}>{comments}</Live></Panel>
      </View>
      {chrome}
      {floats}
    </View>
  );
}

// A panel's box follows its place. Its content stays mounted in every place, hidden when not shown.
function Panel({ place, coverTop, children }: { place: Place; coverTop: number; children: ReactNode }) {
  return (
    <View style={boxStyle(place, coverTop)}>
      <View style={{ flex: 1, minHeight: 0, display: place.shown ? "flex" : "none" }}>{children}</View>
    </View>
  );
}

function boxStyle(place: Place, coverTop: number): ViewStyle {
  if (place.over) {
    if (!place.shown) return { display: "none" };
    // Over the page, and over the page's chrome drawn before it: the page is later in the frame.
    if (place.full) return { position: "absolute", top: coverTop, bottom: 0, left: 0, right: 0, backgroundColor: c.bg, zIndex: 2 };
    return {
      position: "absolute",
      top: coverTop,
      bottom: 0,
      [place.right ? "right" : "left"]: 0,
      width: place.width,
      backgroundColor: c.bg,
      borderRightWidth: place.right ? 0 : 1,
      borderRightColor: c.line,
      zIndex: 2,
      ...shadow(8, 30, 0.14),
    };
  }
  // Beside the page: a column of its width, with its divider on the side that faces the page.
  const divider = place.width > 0 ? 1 : 0;
  return place.right
    ? { width: place.width, flexShrink: 0, borderLeftWidth: divider, borderLeftColor: c.line }
    : { width: place.width, flexShrink: 0, borderRightWidth: divider, borderRightColor: c.line };
}
