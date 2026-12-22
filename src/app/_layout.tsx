// The native stack: inbox, then a pull request or settings pushed on top, with swipe-back.
import { Stack } from "expo-router";
import { useReducedMotion } from "react-native-reanimated";
import { Providers } from "../ui/Providers.tsx";
import { c } from "../ui/theme.ts";

// A deep link to a deeper screen still has the inbox underneath.
export const unstable_settings = { anchor: "index" };

export default function Layout() {
  const reduced = useReducedMotion();
  return (
    <Providers>
      <Stack
        screenOptions={{
          headerShown: false,
          animation: reduced ? "fade" : "default",
          contentStyle: { backgroundColor: c.bg },
        }}
      />
    </Providers>
  );
}
