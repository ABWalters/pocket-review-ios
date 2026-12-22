// A block that scrolls sideways, such as a wide code block or table. While a finger is on one
// that has more to show, swiping must scroll it and never switch tabs.
import { createContext, useContext, useRef } from "react";
import { ScrollView, View, type ScrollViewProps } from "react-native";
import type { SharedValue } from "react-native-reanimated";

export const SwipeBlock = createContext<SharedValue<boolean> | null>(null);

export function SideScroller(props: ScrollViewProps) {
  const block = useContext(SwipeBlock);
  const width = useRef({ view: 0, content: 0 });
  const hold = (on: boolean) => {
    if (block) block.value = on && width.current.content > width.current.view + 1;
  };
  return (
    <View onTouchStart={() => hold(true)} onTouchEnd={() => hold(false)} onTouchCancel={() => hold(false)}>
      <ScrollView
        horizontal
        {...props}
        onLayout={(event) => {
          width.current.view = event.nativeEvent.layout.width;
        }}
        onContentSizeChange={(content) => {
          width.current.content = content;
        }}
      />
    </View>
  );
}
