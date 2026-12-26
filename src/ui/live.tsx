// Whether the screen a comment sits in is on show. A comment on a hidden screen stops its recording,
// so the microphone is never live off screen.
import { createContext, useContext, type ReactNode } from "react";

const LiveContext = createContext(true);

export function Live({ on, children }: { on: boolean; children: ReactNode }) {
  return <LiveContext.Provider value={on}>{children}</LiveContext.Provider>;
}

export const useLive = (): boolean => useContext(LiveContext);
