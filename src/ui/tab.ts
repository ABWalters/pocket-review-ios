// What a tab and its content tell each other. Tabs stay mounted out of view, so media has to hear
// when it is hidden, and a note editor has to say it is open before a swipe can take it away.
import { createContext, useContext, useEffect } from "react";

export const TabShown = createContext(true);
export const OpenEditors = createContext<((change: 1 | -1) => void) | null>(null);

export function useOpenEditor(): void {
  const report = useContext(OpenEditors);
  useEffect(() => {
    report?.(1);
    return () => report?.(-1);
  }, [report]);
}

export function usePauseWhenHidden(pause: () => void): void {
  const shown = useContext(TabShown);
  useEffect(() => {
    if (!shown) pause();
  }, [shown]);
}
