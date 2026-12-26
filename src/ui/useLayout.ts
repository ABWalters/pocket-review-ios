// Reads the window and asks layout.ts what shape it is. Components use this; the rules are in layout.ts.
import { useWindowDimensions } from "react-native";
import { layoutFor, type Layout } from "./layout.ts";

export function useLayout(): Layout {
  const { width, height } = useWindowDimensions();
  return layoutFor(width, height);
}
