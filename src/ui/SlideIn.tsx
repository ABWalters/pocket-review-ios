// The web's page transition: a short slide and fade as a screen arrives.
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { c } from "./theme.ts";

// `from` is 1 to arrive from the right, -1 from the left and 0 to appear at once.
export function SlideIn({ from, children }: { from: -1 | 0 | 1; children: ReactNode }) {
  const reduced = useReducedMotion();
  const away = useSharedValue(reduced ? 0 : Math.abs(from));
  useEffect(() => {
    away.value = withTiming(0, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [away]);
  const style = useAnimatedStyle(() => ({
    flex: 1,
    opacity: 1 - away.value * 0.7,
    transform: [{ translateX: away.value * from * 72 }],
  }));
  return (
    <View style={{ flex: 1, overflow: "hidden", backgroundColor: c.bg }}>
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}
