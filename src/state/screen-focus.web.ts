// On the web there is no native stack. The inbox mounts again when a pull request closes, so the
// mount counts as its return.
import { useEffect } from "react";

export function useScreenFocus(onFocus: () => void): void {
  useEffect(() => onFocus(), []);
}
