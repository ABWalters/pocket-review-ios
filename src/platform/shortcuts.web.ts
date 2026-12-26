// Keys from a browser, also an iPad's hardware keyboard in Safari. Typing in a field is left alone.
import { useEffect, useRef } from "react";
import { actionFor, type Action } from "../domain/shortcuts.ts";

export function useShortcuts(onAction: (action: Action) => void): void {
  const latest = useRef(onAction);
  latest.current = onAction;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const focus = document.activeElement;
      const typing =
        focus instanceof HTMLTextAreaElement ||
        focus instanceof HTMLInputElement ||
        (focus instanceof HTMLElement && focus.isContentEditable);
      const action = actionFor(event, typing);
      if (action === null) return;
      event.preventDefault();
      latest.current(action);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
