// The only drawing the diff needs is its striped removed-line bar, shown here as a solid one.
import React, { isValidElement, type ReactNode } from "react";

export default function Svg({ width, children }: { width: number; children?: ReactNode }) {
  const stroke = isValidElement<{ stroke?: string }>(children) ? children.props.stroke : undefined;
  return React.createElement("View", { style: { width, flexGrow: 1, backgroundColor: stroke } });
}
export const Line = (_props: object) => null;
