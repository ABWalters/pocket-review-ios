// The wide screen's frame for one pull request: a header with the tabs, files on the left, the
// page in the middle and comments on the right. Narrower, files and comments share the left panel.
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowLeft, ArrowUp, SlidersHorizontal } from "lucide-react-native";
import { hunkText, selectionLabel } from "../../domain/pill-state.ts";
import { pullHref, type PullView } from "../../domain/route.ts";
import { navigate } from "../../state/router";
import { Eyebrow, IconButton, Segmented, type } from "../../ui/common.tsx";
import { useLayout } from "../../ui/layout.ts";
import { c } from "../../ui/theme.ts";
import { FoldButton } from "./FoldButton.tsx";
import type { useArticle } from "./useArticle.ts";
import type { Fold } from "./useFold.ts";
import type { Review } from "./useReview.ts";

export const DESK_HEAD = 56;
export const READ_BAR = 44;
const SWITCH = 52;

export type DeskView = Exclude<PullView, "notes">;

export function Desk({
  review,
  view,
  shown,
  artifacts,
  onSettings,
  files,
  comments,
  children,
}: {
  review: Review;
  // What the address asks for, and what the middle column shows for it.
  view: PullView;
  shown: DeskView;
  artifacts: number;
  onSettings: () => void;
  files: ReactNode;
  comments: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { wide } = useLayout();
  const { pull, drafts } = review;
  const [side, setSide] = useState<"files" | "comments">(view === "notes" ? "comments" : "files");
  useEffect(() => {
    if (view === "notes") setSide("comments");
  }, [view]);
  const pick = (next: "files" | "comments") => {
    setSide(next);
    // Leaving the comments also leaves their address.
    if (next === "files" && view === "notes") navigate(pullHref(pull.id, shown));
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
      <View style={{ height: DESK_HEAD, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <IconButton label="Back to pull requests" onPress={() => navigate("#/")}>
          <ArrowLeft size={20} color={c.fg2} />
        </IconButton>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={[type.uiMedium, { fontSize: 14, lineHeight: 19 }]}>{pull.title}</Text>
          <Text numberOfLines={1} style={type.meta}>{pull.repo} · #{pull.number} · {pull.author}</Text>
        </View>
        <Segmented
          label="Pull request sections"
          value={shown}
          onChange={(next) => navigate(pullHref(pull.id, next))}
          options={[
            { value: "overview", label: "Overview" },
            { value: "changes", label: `Changes ${pull.files.length}` },
            { value: "artifacts", label: `Artifacts ${artifacts}` },
          ]}
        />
        <IconButton label="View settings" onPress={onSettings}>
          <SlidersHorizontal size={18} color={c.fg2} />
        </IconButton>
      </View>
      <View style={{ flex: 1, flexDirection: "row", minHeight: 0, paddingBottom: insets.bottom }}>
        <View style={{ width: wide ? 264 : 300, borderRightWidth: 1, borderRightColor: c.line }}>
          {!wide && (
            <View style={{ height: SWITCH, padding: 8, paddingBottom: 0 }}>
              <Segmented
                label="Side panel"
                value={side}
                onChange={pick}
                options={[{ value: "files", label: `Files ${pull.files.length}` }, { value: "comments", label: `Comments ${drafts.length}` }]}
              />
            </View>
          )}
          {wide || side === "files" ? files : null}
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>{children}</View>
        {/* Comments stay mounted here, so unsent text survives the switch and a resize. Narrower,
            they are laid over the left panel. */}
        <View
          style={
            wide
              ? { width: 312, borderLeftWidth: 1, borderLeftColor: c.line }
              : { position: "absolute", top: SWITCH, bottom: insets.bottom, left: 0, width: 299, backgroundColor: c.bg, display: side === "comments" ? "flex" : "none" }
          }
        >
          {wide && (
            <View style={{ height: READ_BAR, justifyContent: "center", paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: c.line }}>
              <Eyebrow>Comments {drafts.length}</Eyebrow>
            </View>
          )}
          {comments}
        </View>
      </View>
    </View>
  );
}

// Above the diff: the file being read, the hunk arrows, fold, and an unsent comment to reopen.
export function ReadingBar({ review, article, fold }: { review: Review; article: ReturnType<typeof useArticle>; fold: Fold }) {
  const insets = useSafeAreaInsets();
  const { path, hunk, hunks } = article.position;
  const slash = path.lastIndexOf("/") + 1;
  const held = review.heldDraft;
  const label = held && selectionLabel(Math.min(held.range.start, held.range.end), Math.max(held.range.start, held.range.end));
  return (
    <View role="toolbar" aria-label="Reading tools" style={{ height: READ_BAR, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingRight: 4, borderBottomWidth: 1, borderBottomColor: c.line }}>
      <Text numberOfLines={1} style={[type.meta, { flex: 1, minWidth: 0, fontSize: 12 }]}>
        {path.slice(0, slash)}
        <Text style={{ color: c.fg }}>{path.slice(slash)}</Text>
      </Text>
      {label && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Open the unsent comment on ${label}`} onPress={review.reopenDraft} style={{ height: 32, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, borderColor: c.line }}>
          <Text style={type.uiMedium}>Draft</Text>
          <Text style={type.meta}>{label}</Text>
        </Pressable>
      )}
      <IconButton label="Previous hunk" disabled={hunks === 0} onPress={() => void article.step(-1)}>
        <ArrowUp size={17} color={c.fg} />
      </IconButton>
      <Text style={type.meta}>{hunkText(hunk, hunks, false)}</Text>
      <IconButton label="Next hunk" disabled={hunks === 0} onPress={() => void article.step(1)}>
        <ArrowDown size={17} color={c.fg} />
      </IconButton>
      <FoldButton fold={fold} top={insets.top + DESK_HEAD + READ_BAR} />
    </View>
  );
}
