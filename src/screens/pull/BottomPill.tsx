// The floating tools while reading: Files, fold, hunk arrows, comments, and the main button.
// It is hidden while a line comment is open, so the composer is never covered. An unsent comment
// that was closed shows as a chip above the pill that reopens it. Every target is 44 px: below 390 px
// the main button drops its word, and below 360 px the hunk position goes too.
import { useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp, Check, Copy, ListTree, MessageSquare, Plus, X } from "lucide-react-native";
import { activeFilterCount, filesLabel } from "../../domain/files-panel.ts";
import { commentsLabel, copiedTip, ctaFor, ctaLabel, hunkText, selectionLabel, type CopyState } from "../../domain/pill-state.ts";
import { pullHref } from "../../domain/route.ts";
import { copyText, shareText } from "../../platform/copy.ts";
import { navigate } from "../../state/router";
import { Button, IconButton, type } from "../../ui/common.tsx";
import { FoldButton } from "./FoldButton.tsx";
import { shadow } from "../../ui/shadow.ts";
import { c } from "../../ui/theme.ts";
import type { Fold } from "./useFold.ts";
import type { Review } from "./useReview.ts";

export function BottomPill({
  review,
  reading,
  hunk,
  onStep,
  onFiles,
  onComments,
  fold,
}: {
  review: Review;
  // False on the Artifacts tab, which has no files or hunks.
  reading: boolean;
  hunk: { current: number; count: number };
  onStep: (direction: 1 | -1) => void;
  onFiles: () => void;
  // Opens the comments in a panel. Without it, the comments are a page of their own.
  onComments?: () => void;
  fold: Fold;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 640;
  const [copy, setCopy] = useState<CopyState>("idle");
  const { drafts, pull, files, viewedCount, composerShown, heldDraft } = review;
  const notes = drafts.length;
  const cta = ctaFor(notes, copy);
  const filterCount = activeFilterCount(review.filters);

  useEffect(() => {
    if (copy !== "copied") return;
    const timer = setTimeout(() => setCopy("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const press = async () => {
    if (notes === 0) return navigate(pullHref(pull.id, "notes", true));
    setCopy((await copyText(review.copy)) ? "copied" : "failed");
  };

  const hair = <View style={{ width: 1, height: 20, backgroundColor: c.line }} />;
  if (reading && composerShown) return null;
  const heldLow = heldDraft ? Math.min(heldDraft.range.start, heldDraft.range.end) : 0;
  const heldHigh = heldDraft ? Math.max(heldDraft.range.start, heldDraft.range.end) : 0;

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: insets.left + 12, right: insets.right + 12, bottom: insets.bottom + 12, alignItems: "flex-end", gap: 8, width: "auto" }}>
      {copy === "copied" && (
        <Text role="status" style={[type.small, { backgroundColor: c.btn, color: c.btnText, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 }]}>
          {copiedTip(notes)}
        </Text>
      )}
      {copy === "failed" && (
        <View role="alert" style={[{ padding: 12, gap: 8, borderRadius: 8, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg }, shadow(8, 28, 0.12)]}>
          <Text style={type.uiMedium}>Couldn't copy to the clipboard</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Button label="Share…" onPress={() => void shareText(review.copy)} />
            <Button label="Open comments" onPress={() => navigate(pullHref(pull.id, "notes"))} />
            <IconButton label="Close" onPress={() => setCopy("idle")}>
              <X size={16} color={c.fg2} />
            </IconButton>
          </View>
        </View>
      )}
      {reading && heldDraft && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Open the unsent comment on ${selectionLabel(heldLow, heldHigh)}`} onPress={review.reopenDraft} style={[{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg }, shadow(8, 28, 0.12)]}>
          <Text style={type.uiMedium}>Draft</Text>
          <Text style={type.meta}>{selectionLabel(heldLow, heldHigh)}</Text>
        </Pressable>
      )}
      <View role="toolbar" aria-label="Reading tools" style={[{ height: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 4, borderRadius: 26, borderWidth: 1, borderColor: c.line, backgroundColor: "rgba(255,255,255,0.97)" }, shadow(8, 28, 0.12)]}>
        {reading && (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={filesLabel(viewedCount, files.length, filterCount)} onPress={onFiles} style={{ minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 6 }}>
              <ListTree size={17} color={c.fg} />
              {wide && <Text style={type.uiMedium}>Files</Text>}
              <Text style={type.meta}>{viewedCount}/{files.length}</Text>
              {filterCount > 0 && <View testID="filter-dot" style={{ position: "absolute", top: 8, left: 20, width: 8, height: 8, borderRadius: 4, backgroundColor: c.fg }} />}
            </Pressable>
            <FoldButton fold={fold} />
            {hair}
            <IconButton label="Previous hunk" disabled={hunk.count === 0} onPress={() => onStep(-1)}>
              <ArrowUp size={17} color={c.fg} />
            </IconButton>
            {/* The arrows have room to spare around their icons, so the position tucks in. */}
            {width >= 360 && <Text pointerEvents="none" style={[type.meta, { marginHorizontal: -6 }]}>{hunkText(hunk.current, hunk.count, false)}</Text>}
            <IconButton label="Next hunk" disabled={hunk.count === 0} onPress={() => onStep(1)}>
              <ArrowDown size={17} color={c.fg} />
            </IconButton>
          </>
        )}
        {notes > 0 && (
          <Pressable accessibilityRole="button" accessibilityLabel={commentsLabel(notes)} onPress={onComments ?? (() => navigate(pullHref(pull.id, "notes")))} style={{ minHeight: 44, minWidth: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 }}>
            <MessageSquare size={16} color={c.fg} />
            <Text style={type.meta}>{notes}</Text>
          </Pressable>
        )}
        <Cta
          label={width >= 390 ? ctaLabel(cta, wide) : null}
          name={cta === "general-comment" ? "Add a general comment" : ctaLabel(cta, wide)}
          icon={cta === "copied" ? <Check size={15} color={c.btnText} /> : cta === "copy" ? <Copy size={15} color={c.btnText} /> : <Plus size={15} color={c.fg} />}
          dark={cta !== "general-comment"}
          onPress={() => void press()}
        />
      </View>
    </View>
  );
}

function Cta({ label, name, icon, dark, onPress }: { label: string | null; name: string; icon: React.ReactNode; dark: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => ({ height: 44, flexDirection: "row", alignItems: "center", gap: 5, minWidth: 44, justifyContent: "center", paddingHorizontal: label ? 12 : 0, borderRadius: 22, backgroundColor: dark ? c.btn : c.track, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {icon}
      {label && <Text style={[type.uiMedium, dark && { color: c.btnText }]}>{label}</Text>}
    </Pressable>
  );
}
