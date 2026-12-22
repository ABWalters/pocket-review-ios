// On web the address is the URL hash, so the browser's back button and reload work.
import { useSyncExternalStore } from "react";
import { parseRoute } from "../domain/route.ts";

export function navigate(href: string): void {
  window.location.hash = href;
}

const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
};

export function useRoute() {
  return parseRoute(
    useSyncExternalStore(subscribe, () => window.location.hash, () => ""),
  );
}
