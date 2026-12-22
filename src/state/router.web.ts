// On web the address is the URL hash, so the browser's back button and reload work.
import { useRef, useSyncExternalStore } from "react";
import { parseRoute, type Route } from "../domain/route.ts";

// Only moves made in the app slide: a browser's own back gesture already animates.
let asked = "";
let inApp = false;
window.addEventListener("hashchange", () => {
  inApp = window.location.hash === asked;
  asked = "";
});

export function navigate(href: string): void {
  asked = href;
  window.location.hash = href;
}

const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

const depth = (route: Route) => (route.page === "list" ? 0 : 1);

export function useRoute() {
  const route = parseRoute(
    useSyncExternalStore(subscribe, () => window.location.hash, () => ""),
  );
  const last = useRef({ depth: depth(route), slide: 0 as -1 | 0 | 1 });
  if (depth(route) !== last.current.depth) {
    const slide = !inApp ? 0 : depth(route) > last.current.depth ? 1 : -1;
    last.current = { depth: depth(route), slide };
  }
  return { route, slide: last.current.slide };
}
