// The tabs side by side. A sideways swipe drags them with the finger; a tap on a tab fades the
// new one in. A tab stays mounted once drawn, so it keeps its scroll position and state.
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Platform, View, useWindowDimensions } from "react-native";
import { GestureDetector, GestureStateManager, PointerType, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { dragPosition, settleIndex } from "../../domain/swipe.ts";
import { OpenEditors, TabShown } from "../../ui/tab.ts";
import { SwipeBlock } from "../../ui/SideScroller.tsx";

// The left and right screen edges belong to the system's and the browser's swipe-back.
const EDGE = 24;
// Reanimated turns these into jumps when Reduce Motion is on.
const SETTLE = { duration: 220 };

export function usePager(index: number) {
  // What the content shows, and where the top row's highlight is. They differ only after a tap.
  const page = useSharedValue(index);
  const pill = useSharedValue(index);
  const opacity = useSharedValue(1);
  const swiped = useRef(index);
  const drawn = useRef(new Set<number>());
  // The neighbours are drawn too, so they are there when the finger pulls them in.
  for (const near of [index - 1, index, index + 1]) drawn.current.add(near);

  useLayoutEffect(() => {
    if (swiped.current === index) return;
    // Not from a swipe: a tap, a button or the browser's back.
    swiped.current = index;
    page.value = index;
    pill.value = withTiming(index, SETTLE);
    opacity.value = withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 180 }));
  }, [index]);

  return { index, page, pill, opacity, swiped, drawn: drawn.current };
}

export type Pager = ReturnType<typeof usePager>;

export function TabPager({
  pager,
  count,
  enabled,
  covered,
  onDrag,
  onSwipe,
  frame,
  children,
}: {
  pager: Pager;
  count: number;
  enabled: boolean;
  // True while something else is drawn over the tabs.
  covered: boolean;
  onDrag: () => void;
  onSwipe: (index: number) => void;
  children: (index: number) => ReactNode;
  // Draws the tabs inside a frame that the swipe covers too, so a swipe starting on a panel
  // beside them still turns the tabs.
  frame?: (tabs: ReactNode) => ReactNode;
}) {
  const { index, page, pill, opacity, swiped } = pager;
  const width = useSharedValue(useWindowDimensions().width);
  const blocked = useSharedValue(false);
  const active = useSharedValue(false);
  const from = useSharedValue(0);
  // How many note editors are open on each tab.
  const [editors, setEditors] = useState<readonly number[]>(() => Array<number>(count).fill(0));
  const report = useCallback((at: number, change: number) => {
    setEditors((open) => open.map((value, tab) => (tab === at ? value + change : value)));
  }, []);

  const settled = (next: number) => {
    swiped.current = next;
    onSwipe(next);
  };

  const pan = usePanGesture({
    enabled: enabled && editors[index] === 0,
    activeOffsetX: [-16, 16],
    failOffsetY: [-12, 12],
    hitSlop: { left: -EDGE, right: -EDGE },
    maxPointers: 1,
    onTouchesMove: (event) => {
      "worklet";
      // A mouse drag selects text, and a wide block scrolls itself.
      if (!active.value && (blocked.value || event.pointerType === PointerType.MOUSE)) {
        GestureStateManager.fail(event.handlerTag);
      }
    },
    onActivate: (event) => {
      "worklet";
      active.value = true;
      from.value = event.translationX;
      scheduleOnRN(onDrag);
    },
    onUpdate: (event) => {
      "worklet";
      const at = dragPosition(index, event.translationX - from.value, width.value, count);
      page.value = at;
      pill.value = Math.max(0, Math.min(count - 1, at));
    },
    onDeactivate: (event) => {
      "worklet";
      active.value = false;
      const next = event.canceled ? index : settleIndex(index, event.translationX, event.velocityX, width.value, count);
      page.value = withTiming(next, SETTLE);
      pill.value = withTiming(next, SETTLE);
      if (next !== index) scheduleOnRN(settled, next);
    },
  });

  const fade = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <SwipeBlock.Provider value={blocked}>
      <GestureDetector gesture={pan} touchAction="pan-y" userSelect="auto" enableContextMenu>
        <View
          collapsable={false}
          onLayout={(event) => {
            width.value = event.nativeEvent.layout.width;
          }}
          // `clip` also stops the browser scrolling sideways to a tab that is out of view.
          style={{ flex: 1, overflow: Platform.OS === "web" ? ("clip" as "hidden") : "hidden" }}
        >
          {(() => {
            const tabs = (
              <Animated.View style={[{ flex: 1 }, fade]}>
                {Array.from({ length: count }, (_, at) =>
                  pager.drawn.has(at) ? (
                    <Page key={at} at={at} current={at === index} shown={at === index && !covered} page={page} width={width} report={report}>
                      {children(at)}
                    </Page>
                  ) : null,
                )}
              </Animated.View>
            );
            return frame ? frame(tabs) : tabs;
          })()}
        </View>
      </GestureDetector>
    </SwipeBlock.Provider>
  );
}

function Page({ at, current, shown, page, width, report, children }: { at: number; current: boolean; shown: boolean; page: SharedValue<number>; width: SharedValue<number>; report: (at: number, change: number) => void; children: ReactNode }) {
  const editing = useCallback((change: number) => report(at, change), [at, report]);
  const style = useAnimatedStyle(() => {
    const near = Math.abs(at - page.value) < 0.999;
    const moved = { transform: [{ translateX: (at - page.value) * width.value }] };
    // On web a hidden tab also leaves the accessibility tree, and keeps its scroll position.
    // `inherit` lets a hidden screen hide its current tab too.
    return Platform.OS === "web"
      ? { ...moved, visibility: (near ? "inherit" : "hidden") as "visible" }
      : { ...moved, opacity: near ? 1 : 0 };
  });
  return (
    <Animated.View
      pointerEvents={current ? "auto" : "none"}
      aria-hidden={!current}
      style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, style]}
    >
      <TabShown.Provider value={shown}>
        <OpenEditors.Provider value={editing}>{children}</OpenEditors.Provider>
      </TabShown.Provider>
    </Animated.View>
  );
}
