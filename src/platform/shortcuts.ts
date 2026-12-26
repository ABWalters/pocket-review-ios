// Hardware keys on iPad, through UIKit's key commands (modules/readthrough-keys). Off iOS the
// commands go nowhere. The native side offers no commands while a text field has focus, so typed
// letters always reach the field.
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import {
  addKeyCommandListener,
  clearKeyCommands,
  setKeyCommands,
} from "../../modules/readthrough-keys";
import { COMMANDS, type Action } from "../domain/shortcuts.ts";

export function useShortcuts(onAction: (action: Action) => void): void {
  const latest = useRef(onAction);
  latest.current = onAction;
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    setKeyCommands(COMMANDS.map(({ action, input }) => ({ id: action, input })));
    const subscription = addKeyCommandListener((id) => latest.current(id as Action));
    return () => {
      subscription.remove();
      clearKeyCommands();
    };
  }, []);
}
