import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { JetBrainsMono_400Regular } from "@expo-google-fonts/jetbrains-mono/400Regular";
import { JetBrainsMono_500Medium } from "@expo-google-fonts/jetbrains-mono/500Medium";
import { InboxScreen } from "./src/screens/InboxScreen.tsx";
import { PullScreen } from "./src/screens/pull/PullScreen.tsx";
import { SettingsScreen } from "./src/screens/SettingsScreen.tsx";
import { AppProvider } from "./src/state/app.tsx";
import { useRoute } from "./src/state/router";

function Screen() {
  const route = useRoute();
  if (route.page === "settings") return <SettingsScreen />;
  if (route.page === "list") return <InboxScreen repos={route.repos} />;
  return <PullScreen key={route.id} {...route} />;
}

export default function App() {
  const [fontsReady] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });
  if (!fontsReady) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppProvider>
        <Screen />
      </AppProvider>
    </SafeAreaProvider>
  );
}
