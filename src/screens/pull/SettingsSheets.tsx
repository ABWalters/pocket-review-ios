// The View sheet. Changes apply at once.
import { Switch, Text, View } from "react-native";
import type { TextSize } from "../../domain/view-settings.ts";
import { useApp } from "../../state/app.tsx";
import { Segmented, type } from "../../ui/common.tsx";
import { Sheet } from "../../ui/Sheet.tsx";
import { c } from "../../ui/theme.ts";

export function ViewSheet({ onClose }: { onClose: () => void }) {
  const { view, setView } = useApp();
  const toggle = (label: string, value: boolean, change: (value: boolean) => void) => (
    <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderBottomWidth: 1, borderBottomColor: c.line2 }}>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={change} trackColor={{ true: c.fg, false: c.line }} thumbColor={c.bg} {...({ activeThumbColor: c.bg } as object)} />
    </View>
  );
  return (
    <Sheet title="View" onClose={onClose}>
      {toggle("Wrap long lines", view.wrap, (wrap) => setView({ wrap }))}
      <View style={{ minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={type.body}>Text size</Text>
        <Segmented<TextSize> label="Text size" value={view.textSize} onChange={(textSize) => setView({ textSize })} options={[{ value: "s", label: "S" }, { value: "m", label: "M" }, { value: "l", label: "L" }]} />
      </View>
      {toggle("Show line numbers", view.lineNumbers, (lineNumbers) => setView({ lineNumbers }))}
      {toggle("Merge changed lines in Markdown and text", view.mergeProse, (mergeProse) => setView({ mergeProse }))}
      {toggle("Quiet spacing, moves and imports", view.quiet, (quiet) => setView({ quiet }))}
      {toggle("Collapse a file when viewed", view.collapseWhenViewed, (collapseWhenViewed) => setView({ collapseWhenViewed }))}
      {toggle("Collapse generated and lock files", view.collapseGenerated, (collapseGenerated) => setView({ collapseGenerated }))}
    </Sheet>
  );
}
