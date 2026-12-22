// A note editor tells the tab it is in that it is open, so a swipe cannot take it off screen.
import { createContext, useContext, useEffect } from "react";

export const OpenEditors = createContext<((change: 1 | -1) => void) | null>(null);

export function useOpenEditor(): void {
  const report = useContext(OpenEditors);
  useEffect(() => {
    report?.(1);
    return () => report?.(-1);
  }, [report]);
}
