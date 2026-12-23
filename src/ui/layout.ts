// The two widths at which the screens change shape. Below `DESK` it is the phone's single column.
import { useWindowDimensions } from "react-native";

const DESK = 900;
const WIDE = 1200;

export function useLayout() {
  const { width } = useWindowDimensions();
  // `desk` puts a list or panel beside the page; `wide` has room for one on each side.
  return { desk: width >= DESK, wide: width >= WIDE };
}
