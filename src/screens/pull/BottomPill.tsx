// The floating tools. Reading: Files, filters, hunk arrows, notes, and the main button. With
// lines selected: clear, Change or Ask, and Note. The main button stays rightmost.
import { useEffect, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowDown, ArrowUp, Check, CircleQuestionMark, Copy, ListFilter, ListTree, MessageSquare, Pencil, Plus, X } from "lucide-react-native";
import { activeFilterCount, filtersLabel } from "../../domain/files-panel.ts";
import { copiedTip, ctaFor, ctaLabel, hunkText, notesLabel, selectionLabel, type CopyState } from "../../domain/pill-state.ts";
import { pullHref } from "../../domain/route.ts";
import { copyText, shareText } from "../../platform/copy.ts";
import { navigate } from "../../state/router";
import { Button, IconButton, type } from "../../ui/common.tsx";
import { shadow } from "../../ui/shadow.ts";
import { c } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

export function BottomPill({
  review,
  reading,
  hunk,
  onStep,
  onFiles,
  onFilters,
}: {
  review: Review;
  // False on the Artifacts tab, which has no files or hunks.
  reading: boolean;
  hunk: { current: number; count: number };
  onStep: (direction: 1 | -1) => void;
  onFiles: () => void;
  onFilters: () => void;
}) {
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < 430;
  const [copy, setCopy] = useState<CopyState>("idle");
  const { drafts, pull, files, viewedCount, selection, kind } = review;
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

  const selected = reading && selection ? selection.range : null;
  const low = selected ? Math.min(selected.start, selected.end) : 0;
  const high = selected ? Math.max(selected.start, selected.end) : 0;
  const hair = <View style={{ width: 1, height: 20, backgroundColor: c.line }} />;

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 12, right: 12, bottom: insets.bottom + 12, alignItems: "flex-end", gap: 8, width: "auto" }}>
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
            <Button label="Open notes" onPress={() => navigate(pullHref(pull.id, "notes"))} />
            <IconButton label="Close" onPress={() => setCopy("idle")}>
              <X size={16} color={c.fg2} />
            </IconButton>
          </View>
        </View>
      )}
      <View role="toolbar" aria-label="Reading tools" style={[{ height: 52, flexDirection: "row", alignItems: "center", gap: 2, paddingHorizontal: 4, borderRadius: 26, borderWidth: 1, borderColor: c.line, backgroundColor: "rgba(255,255,255,0.97)" }, shadow(8, 28, 0.12)]}>
        {selected ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel={`Clear selection, ${selectionLabel(low, high)}`} onPress={review.clearSelection} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10 }}>
              <X size={15} color={c.fg2} />
              <Text style={type.uiMedium}>{selectionLabel(low, high)}</Text>
            </Pressable>
            <View aria-label="Note type" role="group" style={{ flexDirection: "row", backgroundColor: c.track, borderRadius: 20 }}>
              {(["change", "ask"] as const).map((option) => {
                const Icon = option === "change" ? Pencil : CircleQuestionMark;
                return (
                  <IconButton key={option} label={option === "change" ? "Change" : "Ask"} pressed={kind === option} onPress={() => review.setKind(option)} style={[{ borderRadius: 20, minHeight: 40 }, kind === option && { backgroundColor: c.bg, borderWidth: 1, borderColor: c.line }]}>
                    <Icon size={16} color={kind === option ? c.fg : c.muted} />
                  </IconButton>
                );
              })}
            </View>
            <Cta label="Note" name="Add note on selection" icon={<Plus size={15} color={c.btnText} />} dark onPress={() => review.setComposing(true)} />
          </>
        ) : (
          <>
            {reading && (
              <>
                <Pressable accessibilityRole="button" accessibilityLabel={`Files, ${viewedCount} of ${files.length} viewed`} onPress={onFiles} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8 }}>
                  <ListTree size={17} color={c.fg} />
                  {!narrow && <Text style={type.uiMedium}>Files</Text>}
                  <Text style={type.meta}>{viewedCount}/{files.length}</Text>
                </Pressable>
                <IconButton label={filtersLabel(filterCount)} onPress={onFilters} style={{ minWidth: 40 }}>
                  <ListFilter size={17} color={c.fg} />
                  {filterCount > 0 && <View style={{ position: "absolute", top: 8, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: c.fg }} />}
                </IconButton>
                {hair}
                <IconButton label="Previous hunk" disabled={hunk.count === 0} onPress={() => onStep(-1)} style={{ minWidth: 36 }}>
                  <ArrowUp size={17} color={c.fg} />
                </IconButton>
                <Text style={type.meta}>{hunkText(hunk.current, hunk.count, false)}</Text>
                <IconButton label="Next hunk" disabled={hunk.count === 0} onPress={() => onStep(1)} style={{ minWidth: 36 }}>
                  <ArrowDown size={17} color={c.fg} />
                </IconButton>
              </>
            )}
            {notes > 0 && (
              <Pressable accessibilityRole="button" accessibilityLabel={notesLabel(notes)} onPress={() => navigate(pullHref(pull.id, "notes"))} style={{ minHeight: 44, minWidth: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3 }}>
                <MessageSquare size={16} color={c.fg} />
                <Text style={type.meta}>{notes}</Text>
              </Pressable>
            )}
            <Cta
              label={ctaLabel(cta, !narrow)}
              name={cta === "general-note" ? "Add a general note" : ctaLabel(cta, !narrow)}
              icon={cta === "copied" ? <Check size={15} color={c.btnText} /> : cta === "copy" ? <Copy size={15} color={c.btnText} /> : <Plus size={15} color={c.fg} />}
              dark={cta !== "general-note"}
              onPress={() => void press()}
            />
          </>
        )}
      </View>
    </View>
  );
}

function Cta({ label, name, icon, dark, onPress }: { label: string; name: string; icon: React.ReactNode; dark: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} style={({ pressed }) => ({ height: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 14, borderRadius: 22, backgroundColor: dark ? c.btn : c.track, transform: [{ scale: pressed ? 0.95 : 1 }] })}>
      {icon}
      <Text style={[type.uiMedium, dark && { color: c.btnText }]}>{label}</Text>
    </Pressable>
  );
}
