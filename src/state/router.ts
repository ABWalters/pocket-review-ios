// The current address. On iOS it is held in memory; screens offer their own back buttons.
import { useSyncExternalStore } from "react";
import { Settings } from "react-native";
import { parseRoute } from "../domain/route.ts";

// CI takes Simulator screenshots with the launch argument `-openPR 12`: the demo pull request.
let current = Settings.get("openPR") ? "#/pr/acme~widgets~12/changes" : "#/";
const listeners = new Set<() => void>();

export function navigate(href: string): void {
  current = href;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useRoute() {
  return parseRoute(useSyncExternalStore(subscribe, () => current, () => current));
}
