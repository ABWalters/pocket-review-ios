// The window's size in points. The Blood host reports it; Rune keeps the default.
import { useSyncExternalStore } from "react";
import { WINDOW } from "./encode.ts";

let size = { ...WINDOW, scale: 1, fontScale: 1 };
const listeners = new Set<() => void>();

export function resize(width: number, height: number): void {
  if (width === size.width && height === size.height) return;
  size = { ...size, width, height };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useWindowDimensions = () => useSyncExternalStore(subscribe, () => size);
