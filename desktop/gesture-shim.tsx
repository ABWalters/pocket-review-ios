// Reanimated, worklets and gesture handler: no animation or swiping on the desktop.
import { useReducer, useState, type ReactNode } from "react";

export default { View: "View" };
// No animation, but a change still has to draw: nothing else would rerun `useAnimatedStyle`.
export function useSharedValue<T>(initial: T) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  return useState(() => {
    let value = initial;
    return {
      get value() { return value; },
      set value(next: T) {
        if (Object.is(next, value)) return;
        value = next;
        redraw();
      },
    };
  })[0];
}
export const useAnimatedStyle = <T,>(style: () => T) => style();
export const withTiming = <T,>(value: T) => value;
export const withSequence = <T,>(...values: T[]) => values[values.length - 1];
export const useReducedMotion = () => true;
export const scheduleOnRN = <A extends unknown[]>(run: (...args: A) => void, ...args: A) =>
  run(...args);
export const GestureDetector = ({ children }: { children: ReactNode }) => children;
export const usePanGesture = () => ({});
export const GestureStateManager = { fail: () => undefined };
export const PointerType = { MOUSE: 0 };
