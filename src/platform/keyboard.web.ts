// A browser says nothing about the keyboard; a focused text field stands in for it.
import { useEffect, useState } from "react";

export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onIn = (event: FocusEvent) =>
      setOpen(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement);
    const onOut = () => setOpen(false);
    document.addEventListener("focusin", onIn);
    document.addEventListener("focusout", onOut);
    return () => {
      document.removeEventListener("focusin", onIn);
      document.removeEventListener("focusout", onOut);
    };
  }, []);
  return open;
}
