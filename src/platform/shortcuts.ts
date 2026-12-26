// Keyboard shortcuts need a browser's key events. The native app has none without a new module, so
// its hardware keyboard is not wired up yet; the reading tools still work by touch.
import type { Action } from "../domain/shortcuts.ts";

export function useShortcuts(_onAction: (action: Action) => void): void {}
