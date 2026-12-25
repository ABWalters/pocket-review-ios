// Hardware-keyboard shortcuts on iPad (UIKeyCommand). Off iOS, and in any build without this
// native module, every call does nothing, so callers need no platform checks of their own.
import { requireOptionalNativeModule, type EventSubscription } from "expo";

export type KeyModifier = "command" | "shift" | "option" | "control";

export interface KeyCommand {
  // Echoed back to the listener when the command fires.
  readonly id: string;
  // A single character, or one of: return, escape, space, tab, up, down, left, right.
  readonly input: string;
  readonly modifiers?: readonly KeyModifier[];
}

type KeyEvents = {
  onKeyCommand: (event: { id: string }) => void;
};

// The native module is also its own event emitter at runtime; the typed subset is declared here.
interface NativeKeys {
  setKeyCommands(commands: readonly KeyCommand[]): void;
  clearKeyCommands(): void;
  addListener<K extends keyof KeyEvents>(
    name: K,
    listener: KeyEvents[K],
  ): EventSubscription;
}

const native = requireOptionalNativeModule<NativeKeys>("ReadthroughKeys");

// Replaces the whole set of commands.
export function setKeyCommands(commands: readonly KeyCommand[]): void {
  native?.setKeyCommands(
    commands.map((command) => ({
      ...command,
      modifiers: command.modifiers ?? [],
    })),
  );
}

export function clearKeyCommands(): void {
  native?.clearKeyCommands();
}

export function addKeyCommandListener(listener: (id: string) => void): {
  remove(): void;
} {
  const subscription = native?.addListener("onKeyCommand", (event) =>
    listener(event.id),
  );
  return { remove: () => subscription?.remove() };
}
