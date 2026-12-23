import { AppProvider } from "../src/state/app.tsx";
import { InboxScreen } from "../src/screens/InboxScreen.tsx";

export function DesktopApp() {
  return (
    <AppProvider>
      <InboxScreen repos={[]} />
    </AppProvider>
  );
}
