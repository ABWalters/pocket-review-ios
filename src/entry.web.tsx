// Web: one page addressed by its URL hash, so it can be served as plain static files.
import { registerRootComponent } from "expo";
import { InboxScreen } from "./screens/InboxScreen.tsx";
import { PullScreen } from "./screens/pull/PullScreen.tsx";
import { SettingsScreen } from "./screens/SettingsScreen.tsx";
import { useRoute } from "./state/router.web";
import { Providers } from "./ui/Providers.tsx";
import { SlideIn } from "./ui/SlideIn.tsx";

function Screen() {
  const { route, slide } = useRoute();
  return (
    <SlideIn key={route.page === "pull" ? route.id : route.page} from={slide}>
      {route.page === "settings" ? (
        <SettingsScreen />
      ) : route.page === "list" ? (
        <InboxScreen repos={route.repos} />
      ) : (
        <PullScreen {...route} />
      )}
    </SlideIn>
  );
}

registerRootComponent(() => (
  <Providers>
    <Screen />
  </Providers>
));
