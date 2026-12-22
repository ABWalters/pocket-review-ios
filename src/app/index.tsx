import { useEffect } from "react";
import { Settings } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { parseRepoFilter } from "../domain/pull-page.ts";
import { pullHref } from "../domain/route.ts";
import { InboxScreen } from "../screens/InboxScreen.tsx";
import { navigate } from "../state/router";

// CI takes Simulator screenshots with the launch argument `-openPR 12`: the demo pull request.
let openPr = Boolean(Settings.get("openPR"));

export default function Inbox() {
  const { repo } = useLocalSearchParams<{ repo?: string }>();
  useEffect(() => {
    if (!openPr) return;
    openPr = false;
    navigate(pullHref("acme~widgets~12", "changes"));
  }, []);
  return <InboxScreen repos={parseRepoFilter(repo)} />;
}
