// The desktop has no address bar: the route is one value shared by the screens.
import { useSyncExternalStore } from "react";
import { parseRoute } from "../src/domain/route.ts";

let address = "#/";
const listeners = new Set<() => void>();

export function navigate(href: string): void {
  address = href;
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useRoute = () => parseRoute(useSyncExternalStore(subscribe, () => address));
