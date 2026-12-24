// Calls `onActive` each time the app comes to the front. On the web, that is a tab that becomes visible.
import { useEffect, useRef } from "react";
import { AppState } from "react-native";

export function useAppActive(onActive: () => void): void {
  const latest = useRef(onActive);
  latest.current = onActive;
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") latest.current();
    });
    return () => subscription.remove();
  }, []);
}
