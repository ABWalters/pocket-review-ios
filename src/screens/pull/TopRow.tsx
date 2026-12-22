// Back, the four tabs, and view settings. The current tab is wider and shows its word.
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { ArrowLeft, FileDiff, Layers, MessageSquareText, ScrollText, SlidersHorizontal } from "lucide-react-native";
import { pullHref, type PullView } from "../../domain/route.ts";
import { navigate } from "../../state/router";
import { IconButton, type } from "../../ui/common.tsx";
import { shadow } from "../../ui/shadow.ts";
import { c } from "../../ui/theme.ts";

export const TOP_ROW = 52;

export const TABS: readonly { view: PullView; word: string; Icon: typeof Layers }[] = [
  { view: "overview", word: "Overview", Icon: ScrollText },
  { view: "changes", word: "Changes", Icon: FileDiff },
  { view: "artifacts", word: "Artifacts", Icon: Layers },
  { view: "notes", word: "Comments", Icon: MessageSquareText },
];

// The current tab's flex, and all four added up, so the highlight can be placed in percent. At 2.6
// the current tab fits "Comments" with its icon and count at 320 px.
const ON = 2.6;
const ALL = ON + TABS.length - 1;

// `at` is the highlight's place in tabs, fractional while a swipe is under way.
function Highlight({ at }: { at: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ left: `${(at.value * 100) / ALL}%` }));
  return (
    <Animated.View
      testID="tab-highlight"
      pointerEvents="none"
      style={[{ position: "absolute", top: 0, bottom: 0, width: `${(ON * 100) / ALL}%`, borderRadius: 20, backgroundColor: c.bg }, shadow(1, 2, 0.08), style]}
    />
  );
}

// Each tab widens as the highlight reaches it, so the two stay in step.
function Tab({ index, at, children }: { index: number; at: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => ({ flex: 1 + (ON - 1) * Math.max(0, 1 - Math.abs(at.value - index)) }));
  return <Animated.View style={[{ flexDirection: "row" }, style]}>{children}</Animated.View>;
}

export function TopRow({
  id,
  view,
  at,
  counts,
  onSettings,
}: {
  id: string;
  view: PullView;
  at: SharedValue<number>;
  counts: Partial<Record<PullView, number>>;
  onSettings: () => void;
}) {
  return (
    <View style={{ height: TOP_ROW, width: "100%", maxWidth: 680, alignSelf: "center", flexDirection: "row", alignItems: "center", paddingHorizontal: 6, gap: 4 }}>
      <IconButton label="Back to pull requests" onPress={() => navigate("#/")}>
        <ArrowLeft size={20} color={c.fg2} />
      </IconButton>
      <View role="tablist" style={{ flex: 1, flexDirection: "row", backgroundColor: c.track, borderRadius: 24, padding: 3, height: 46 }}>
        <View style={{ flex: 1, flexDirection: "row" }}>
          <Highlight at={at} />
          {TABS.map(({ view: tab, word, Icon }, index) => {
            const on = tab === view;
            const count = counts[tab];
            return (
              <Tab key={tab} index={index} at={at}>
                <Pressable
                  role="tab"
                  aria-selected={on}
                  accessibilityLabel={count === undefined ? word : `${word} ${count}`}
                  onPress={() => navigate(pullHref(id, tab))}
                  style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, borderRadius: 20 }}
                >
                  <Icon size={16} color={on ? c.fg : c.muted} />
                  {on && <Text numberOfLines={1} style={[type.uiMedium, { fontSize: 12 }]}>{word}</Text>}
                  {count !== undefined && <Text style={[type.meta, { color: on ? c.fg : c.muted }]}>{count}</Text>}
                </Pressable>
              </Tab>
            );
          })}
        </View>
      </View>
      <IconButton label="View settings" onPress={onSettings}>
        <SlidersHorizontal size={18} color={c.fg2} />
      </IconButton>
    </View>
  );
}
