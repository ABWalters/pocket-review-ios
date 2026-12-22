// The Filters sheet and the View sheet. Changes apply at once.
import { Pressable, Switch, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import { CHIPS, isFiltered, NO_FILTERS, type Chip } from "../../domain/files-panel.ts";
import type { TextSize } from "../../domain/view-settings.ts";
import { useApp } from "../../state/app.tsx";
import { Button, SearchField, Segmented, type } from "../../ui/common.tsx";
import { Sheet } from "../../ui/Sheet.tsx";
import { c } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

export function FiltersSheet({ review, onClose }: { review: Review; onClose: () => void }) {
  const { filters, setFilters, shown, files } = review;
  const toggle = (chip: Chip) =>
    setFilters({
      ...filters,
      chips: filters.chips.includes(chip) ? filters.chips.filter((item) => item !== chip) : [...filters.chips, chip],
    });
  return (
    <Sheet title="Filters" onClose={onClose}>
      <SearchField placeholder="Filter by path" value={filters.query} onChangeText={(query) => setFilters({ ...filters, query })} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {CHIPS.map((chip) => {
          const on = filters.chips.includes(chip.id);
          return (
            <Pressable key={chip.id} accessibilityRole="button" aria-pressed={on} onPress={() => toggle(chip.id)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: on ? c.fg : c.line, backgroundColor: on ? c.fg : c.bg }}>
              {on && <Check size={13} color={c.btnText} />}
              <Text style={[type.uiMedium, on && { color: c.btnText }]}>{chip.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Segmented label="Sort" value={review.order} onChange={review.setOrder} options={[{ value: "reading", label: "Reading" }, { value: "changed", label: "Most changed" }]} />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text aria-live="polite" style={type.meta}>
          {isFiltered(filters) ? `${shown.length} of ${files.length} files` : `${files.length} files`}
        </Text>
        <Button label="Clear all" kind="plain" disabled={!isFiltered(filters)} onPress={() => setFilters(NO_FILTERS)} />
      </View>
    </Sheet>
  );
}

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
