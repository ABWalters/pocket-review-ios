// Hardware keys on iPad, through UIKit's key commands (modules/readthrough-keys). Off iOS the
// commands go nowhere. While a text field has focus the on-screen keyboard is up, and then the
// letters belong to the text, so the presses are ignored.
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import {
  addKeyCommandListener,
  clearKeyCommands,
  setKeyCommands,
} from "../../modules/readthrough-keys";
import { COMMANDS, type Action } from "../domain/shortcuts.ts";
import { useKeyboardOpen } from "./keyboard";

export function useShortcuts(onAction: (action: Action) => void): void {
  const latest = useRef(onAction);
  latest.current = onAction;
  const typing = useRef(false);
  typing.current = useKeyboardOpen();
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    setKeyCommands(
      COMMANDS.map(({ action, input }) => ({ id: action, input })),
    );
    const subscription = addKeyCommandListener((id) => {
      if (!typing.current) latest.current(id as Action);
    });
    return () => {
      subscription.remove();
      clearKeyCommands();
    };
  }, []);
}
