// Reanimated, worklets and gesture handler: no animation or swiping on the desktop.
import { useRef, type ReactNode } from "react";

export default { View: "View" };
export const useSharedValue = <T,>(value: T) => useRef({ value }).current;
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
