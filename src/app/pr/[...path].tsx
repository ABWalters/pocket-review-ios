// `/pr/<id>[/<tab>[/<artifact>]]`, the same shape as the web's address.
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
import { parseRoute } from "../../domain/route.ts";
import { PullScreen } from "../../screens/pull/PullScreen.tsx";

export default function Pull() {
  const { path, compose } = useLocalSearchParams<{ path: string[]; compose?: string }>();
  const parts = [path].flat().map(encodeURIComponent).join("/");
  const route = parseRoute(`#/pr/${parts}${compose === "1" ? "?compose=1" : ""}`);
  if (route.page !== "pull") return <Redirect href="/" />;
  return (
    <>
      {/* In the artifact reader, swiping back would skip past the artifacts list. */}
      {/* Swipe-back only from the screen edge: iOS 26 would take it from anywhere, and swiping
          across the page switches tabs. */}
      <Stack.Screen options={{ gestureEnabled: route.artifact === null, fullScreenGestureEnabled: false }} />
      <PullScreen key={route.id} {...route} />
    </>
  );
}
