// A query belongs to the client it was made with, so a screen starts again with a new token.
import type { ComponentType } from "react";
import { useApp } from "./app.tsx";

export function scoped<P extends object>(Screen: ComponentType<P>) {
  return function Scoped(props: P) {
    return <Screen key={useApp().session} {...props} />;
  };
}
