// One button that collapses or expands every file. Holding it opens a menu with all the commands,
// Collapse viewed among them. The Files sheet has the same commands written out, for readers who
// cannot hold.
import { useRef, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronsDownUp, ChevronsUpDown } from "lucide-react-native";
import { foldToggle, type CollapseMode } from "../../domain/collapse.ts";
import { IconButton, type } from "../../ui/common.tsx";
import { shadow } from "../../ui/shadow.ts";
import { c } from "../../ui/theme.ts";
import type { Fold } from "./useFold.ts";

// `top` opens the menu below a button at the top of the screen instead of above the pill.
export function FoldButton({ fold, top }: { fold: Fold; top?: number }) {
  const insets = useSafeAreaInsets();
  const [menu, setMenu] = useState(false);
  const { counts, run } = fold;
  // Lifting the finger that opened the menu also clicks on the web, on the scrim by then. Only a
  // press that starts on the scrim closes the menu.
  const armed = useRef(false);
  const open = () => {
    armed.current = false;
    setMenu(true);
  };
  const toggle = foldToggle(counts);
  const Icon = toggle.mode === "collapse-all" ? ChevronsDownUp : ChevronsUpDown;
  const items = [
    { mode: "collapse-all", label: "Collapse all", Icon: ChevronsDownUp, count: counts.open },
    { mode: "collapse-viewed", label: "Collapse viewed", Icon: Check, count: counts.viewedOpen },
    { mode: "expand-all", label: "Expand all", Icon: ChevronsUpDown, count: counts.closed },
  ] as const;
  const pick = (mode: CollapseMode) => {
    setMenu(false);
    run(mode);
  };
  return (
    <>
      <IconButton
        label={toggle.label}
        hint="Hold for more commands"
        disabled={counts.open + counts.closed === 0}
        onPress={() => run(toggle.mode)}
        onLongPress={open}
      >
        <Icon size={17} color={c.fg} />
      </IconButton>
      {menu && (
        <Modal transparent visible animationType="fade" onRequestClose={() => setMenu(false)}>
          <Pressable
            accessibilityLabel="Close menu"
            onPressIn={() => (armed.current = true)}
            onPress={() => armed.current && setMenu(false)}
            style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
          />
          <View
            role="menu"
            aria-label="Collapse and expand"
            style={[
              {
                position: "absolute",
                right: 12,
                ...(top === undefined ? { bottom: insets.bottom + 72 } : { top }),
                width: 232,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: c.line,
                backgroundColor: c.bg,
              },
              shadow(12, 36, 0.16),
            ]}
          >
            {items.map((item, at) => (
              <Pressable
                key={item.mode}
                role="menuitem"
                aria-disabled={item.count === 0}
                disabled={item.count === 0}
                onPress={() => pick(item.mode)}
                style={{
                  height: 48,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 14,
                  borderTopWidth: at === 0 ? 0 : 1,
                  borderTopColor: c.line2,
                  opacity: item.count === 0 ? 0.45 : 1,
                }}
              >
                <item.Icon size={17} color={c.fg} />
                <Text style={[type.uiMedium, { flex: 1 }]}>{item.label}</Text>
                <Text style={type.meta}>{item.count}</Text>
              </Pressable>
            ))}
          </View>
        </Modal>
      )}
    </>
  );
}
