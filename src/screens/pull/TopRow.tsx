// Back, the four tabs, and view settings. The current tab is wider and shows its word.
import { Pressable, Text, View } from "react-native";
import { ArrowLeft, FileDiff, Layers, MessageSquareText, ScrollText, SlidersHorizontal } from "lucide-react-native";
import { pullHref, type PullView } from "../../domain/route.ts";
import { navigate } from "../../state/router";
import { IconButton, type } from "../../ui/common.tsx";
import { shadow } from "../../ui/shadow.ts";
import { c } from "../../ui/theme.ts";

export const TOP_ROW = 52;

const TABS: readonly { view: PullView; word: string; Icon: typeof Layers }[] = [
  { view: "overview", word: "Overview", Icon: ScrollText },
  { view: "changes", word: "Changes", Icon: FileDiff },
  { view: "artifacts", word: "Artifacts", Icon: Layers },
  { view: "notes", word: "Notes", Icon: MessageSquareText },
];

export function TopRow({
  id,
  view,
  counts,
  onSettings,
}: {
  id: string;
  view: PullView;
  counts: Partial<Record<PullView, number>>;
  onSettings: () => void;
}) {
  return (
    <View style={{ height: TOP_ROW, width: "100%", maxWidth: 680, alignSelf: "center", flexDirection: "row", alignItems: "center", paddingHorizontal: 6, gap: 4 }}>
      <IconButton label="Back to pull requests" onPress={() => navigate("#/")}>
        <ArrowLeft size={20} color={c.fg2} />
      </IconButton>
      <View role="tablist" style={{ flex: 1, flexDirection: "row", backgroundColor: c.track, borderRadius: 24, padding: 3, height: 46 }}>
        {TABS.map(({ view: tab, word, Icon }) => {
          const on = tab === view;
          const count = counts[tab];
          return (
            <Pressable
              key={tab}
              role="tab"
              aria-selected={on}
              accessibilityLabel={count === undefined ? word : `${word} ${count}`}
              onPress={() => navigate(pullHref(id, tab))}
              style={[{ flex: on ? 1.9 : 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 20 }, on && [{ backgroundColor: c.bg }, shadow(1, 2, 0.08)]]}
            >
              <Icon size={16} color={on ? c.fg : c.muted} />
              {on && <Text numberOfLines={1} style={[type.uiMedium, { fontSize: 12 }]}>{word}</Text>}
              {count !== undefined && <Text style={[type.meta, { color: on ? c.fg : c.muted }]}>{count}</Text>}
            </Pressable>
          );
        })}
      </View>
      <IconButton label="View settings" onPress={onSettings}>
        <SlidersHorizontal size={18} color={c.fg2} />
      </IconButton>
    </View>
  );
}
