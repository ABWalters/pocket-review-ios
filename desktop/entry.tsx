import { View } from "react-native";
import { InboxScreen } from "../src/screens/InboxScreen.tsx";
import { PullScreen } from "../src/screens/pull/PullScreen.tsx";
import { AppProvider } from "../src/state/app.tsx";
import { useRoute } from "./router-shim.ts";

function Screens() {
  const route = useRoute();
  return (
    <View style={{ flex: 1 }}>
      {/* The inbox stays mounted at zero height, so hosts keep its pages and scroll position. */}
      <View style={route.page === "pull" ? { height: 0, overflow: "hidden" } : { flex: 1 }}>
        <InboxScreen repos={route.page === "list" ? route.repos : []} />
      </View>
      {route.page === "pull" && <PullScreen key={route.id} {...route} />}
    </View>
  );
}

export function DesktopApp() {
  return (
    <AppProvider>
      <Screens />
    </AppProvider>
  );
}
