// The tablet and desk header, the switch between files and comments in a side panel, and the
// reading bar on a three-column screen. The frame that places them is PullFrame.
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowLeft, ArrowUp, PanelLeft, SlidersHorizontal } from "lucide-react-native";
import { hunkText, selectionLabel } from "../../domain/pill-state.ts";
import { pullHref, type PullView } from "../../domain/route.ts";
import { navigate } from "../../state/router";
import { IconButton, Segmented, type } from "../../ui/common.tsx";
import { type Side } from "../../ui/layout.ts";
import { c } from "../../ui/theme.ts";
import { FoldButton } from "./FoldButton.tsx";
import type { useArticle } from "./useArticle.ts";
import type { Fold } from "./useFold.ts";
import type { Review } from "./useReview.ts";

export const DESK_HEAD = 56;
export const READ_BAR = 44;
export const SWITCH = 52;

export type DeskView = Exclude<PullView, "notes">;

export function DeskHeader({
  review,
  shown,
  artifacts,
  onSettings,
  panel,
  hideable,
}: {
  review: Review;
  // The page shown beside the panel, which is never the comments.
  shown: DeskView;
  artifacts: number;
  onSettings: () => void;
  panel: { open: boolean; toggle: () => void };
  // Narrower than WIDE, the panel can be hidden to give the page the room.
  hideable: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { pull } = review;
  return (
    <View style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, backgroundColor: c.bg }}>
      <View style={{ height: DESK_HEAD, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <IconButton label="Back to pull requests" onPress={() => navigate("#/")}>
          <ArrowLeft size={20} color={c.fg2} />
        </IconButton>
        {hideable && (
          <IconButton label={panel.open ? "Hide side panel" : "Show files and comments"} pressed={panel.open} onPress={panel.toggle} style={{ borderRadius: 8 }}>
            <PanelLeft size={19} color={c.fg2} />
          </IconButton>
        )}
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
    </View>
  );
}

// The panel's two pages: files, or comments. Both stay mounted, so switching loses no draft.
export function PanelSwitch({
  side,
  files,
  comments,
  onPick,
}: {
  side: Side;
  files: number;
  comments: number;
  onPick: (side: Side) => void;
}) {
  return (
    <View style={{ height: SWITCH, padding: 8, paddingBottom: 0 }}>
      <Segmented
        label="Side panel"
        value={side}
        onChange={onPick}
        options={[
          { value: "files", label: `Files ${files}` },
          { value: "comments", label: `Comments ${comments}` },
        ]}
      />
    </View>
  );
}

// Above the diff on a three-column screen: the file being read, the hunk arrows, fold, and an
// unsent comment to reopen. Narrower screens keep the hunk arrows by the thumb, in the pill.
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
