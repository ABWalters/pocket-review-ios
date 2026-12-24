// Calls `onFocus` each time this screen comes back into view in the native stack, such as after a
// pull request closes and the inbox is shown again.
import { useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";

export function useScreenFocus(onFocus: () => void): void {
  const latest = useRef(onFocus);
  latest.current = onFocus;
  useFocusEffect(useCallback(() => latest.current(), []));
}
