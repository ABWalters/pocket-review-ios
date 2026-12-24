// The host-neutral protocol: React host instances to a JSON tree of rows, columns and text.
// Rune reads the props it knows and ignores the rest; Blood also reads `spans` and `pin`.
export type Props = Record<string, unknown>;
export type TextLeaf = { text: string };
export type Instance = { id: number; type: string; props: Props; children: Child[] };
export type Child = Instance | TextLeaf;
export type Node = { id: number; kind: "row" | "col" | "text"; key: null; props: Props; children?: Node[] };

export const isTextLeaf = (child: Child): child is TextLeaf => "text" in child;

const NUMERIC: Record<string, string> = {
  width: "w", height: "h", minWidth: "min_w", maxWidth: "max_w",
  minHeight: "min_h", maxHeight: "max_h", flexGrow: "grow", flexShrink: "shrink",
  padding: "pad", paddingHorizontal: "px", paddingVertical: "py", paddingTop: "pt",
  paddingRight: "pr", paddingBottom: "pb", paddingLeft: "pl", marginTop: "mt",
  marginRight: "mr", marginBottom: "mb", marginLeft: "ml", gap: "gap",
  borderRadius: "radius", borderWidth: "border_width", fontSize: "font_size",
  lineHeight: "line_height", letterSpacing: "tracking",
};
export const WINDOW = { width: 960, height: 760 };
const ALIGN: Record<string, string> = { "flex-start": "start", "flex-end": "end" };
const JUSTIFY: Record<string, string> = {
  ...ALIGN, "space-between": "between", "space-around": "around", "space-evenly": "evenly",
};
// Rune rejects a whole tree for one value it does not know, so only its own are sent.
const TEXT_ALIGN: Record<string, string> = { left: "start", center: "center", right: "end" };
const ROLES = new Set(["group", "button", "text", "heading", "link", "switch", "checkbox", "radio",
  "list", "option", "tab", "tab_list", "tab_panel", "dialog", "toolbar", "status", "alert"]);

function flatten(style: unknown): Props {
  if (!style || typeof style !== "object") return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
  return style as Props;
}

// Hex only: Rune does not read `rgba()`. Alpha is dropped, as every use here is nearly opaque.
function hex(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (value.startsWith("#")) return value;
  const rgb = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(value);
  if (!rgb || Number(rgb[4] ?? 1) < 0.5) return undefined;
  return `#${rgb.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`;
}

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;

function percent(value: unknown): number | undefined {
  const found = /^([\d.]+)%$/.exec(String(value));
  return found ? Number(found[1]) / 100 : undefined;
}

function layout(style: Props): Props {
  const out: Props = {};
  for (const [source, target] of Object.entries(NUMERIC)) {
    const value = style[source];
    if (typeof value === "number") out[target] = value;
    if (value === "100%") out[`${target}_full`] = true;
    else if (target === "w" && percent(value) !== undefined) out.w_pct = percent(value);
  }
  // Single border sides, such as separators and column dividers, each in its own colour.
  for (const side of SIDES) {
    const width = style[`border${side}Width`];
    if (typeof width !== "number" || width <= 0) continue;
    const name = `border_${side.toLowerCase()}`;
    out[name] = width;
    const color = hex(style[`border${side}Color`] ?? style.borderColor);
    if (color) out[`${name}_color`] = color;
  }
  if (style.alignSelf === "flex-start") out.self_start = true;
  if (style.marginLeft === "auto") out.ml_auto = true;
  if (typeof style.flex === "number" && style.flex > 0) out.grow = style.flex;
  // React Native shadows, for Blood.
  if (typeof style.shadowOpacity === "number") {
    Object.assign(out, {
      shadow_alpha: style.shadowOpacity,
      shadow_blur: Number(style.shadowRadius ?? 0),
      shadow_dy: Number((style.shadowOffset as { height?: number } | undefined)?.height ?? 0),
    });
  }
  const fill = hex(style.backgroundColor);
  if (fill) out.fill = fill;
  const border = hex(style.borderColor ?? style.borderTopColor);
  if (border) out.border_color = border;
  const color = hex(style.color);
  if (color) out.color = color;
  if (style.fontFamily) out.mono = String(style.fontFamily).toLowerCase().includes("mono");
  const weight = style.fontWeight ?? /_(\d{3})/.exec(String(style.fontFamily ?? ""))?.[1];
  if (weight) out.font_weight = Number(weight) || 400;
  if (style.alignItems) out.align_items = ALIGN[String(style.alignItems)] ?? style.alignItems;
  if (style.alignSelf === "center") out.center = true;
  if (style.justifyContent) {
    out.justify = JUSTIFY[String(style.justifyContent)] ?? style.justifyContent;
  }
  if (style.flexWrap === "wrap") out.flex_wrap = true;
  const textAlign = TEXT_ALIGN[String(style.textAlign)];
  if (textAlign) out.text_align = textAlign;
  if (style.position === "absolute") pin(style, out);
  return out;
}

// A box filling its parent is just a growing child. A floating bar keeps its edges in `pin` for
// Blood; Rune only takes a position, worked out from the window the React side assumes.
function pin(style: Props, out: Props): void {
  const edges: Record<string, number> = {};
  for (const side of ["top", "left", "right", "bottom"]) {
    const value = style[side];
    if (typeof value === "number") edges[side] = value;
  }
  const { top, left = 0, right, bottom } = edges;
  const across = percent(style.left);
  if (top === 0 && bottom === 0 && edges.left === 0 && right === 0) {
    Object.assign(out, { grow: 1, w_full: true });
    return;
  }
  out.pin = across === undefined ? edges : { ...edges, left_pct: across };
  // The diff's narrow edge bar is left to flow in Rune.
  if (right === undefined) return;
  const y = top ?? WINDOW.height - (bottom ?? 0) - 48;
  Object.assign(out, { absolute: [left, y], w: WINDOW.width - left - right });
}

type Span = { text: string; color?: string; fill?: string };

// Nested `Text` becomes a flat list of styled runs.
function spans(instance: Instance, inherited: Omit<Span, "text">): Span[] {
  return instance.children.flatMap((child) => {
    if (isTextLeaf(child)) return [{ ...inherited, text: child.text }];
    const style = flatten(child.props.style);
    const color = hex(style.color);
    const fill = hex(style.backgroundColor);
    return spans(child, { ...inherited, ...(color && { color }), ...(fill && { fill }) });
  });
}

// Text fields, for a host that has them (Blood). The host owns the text being typed; `rev` rises
// when the app changes it for another reason, such as clearing a saved token.
export interface Inputs {
  readonly props: Map<number, Props>;
  readonly typed: Map<number, string>;
  readonly revs: Map<number, number>;
}

function field(inputs: Inputs, id: number, props: Props) {
  inputs.props.set(id, props);
  const typed = inputs.typed.get(id);
  if (typeof props.value === "string" && typed !== undefined && props.value !== typed) {
    inputs.typed.delete(id);
    inputs.revs.set(id, (inputs.revs.get(id) ?? 0) + 1);
  }
  return {
    value: typeof props.value === "string" ? props.value : "",
    rev: inputs.revs.get(id) ?? 0,
    placeholder: String(props.placeholder ?? ""),
    secret: props.secureTextEntry === true,
  };
}

export function encoder(presses: Map<number, () => void>, inputs?: Inputs) {
  function encode(instance: Instance): Node | null {
    const { type, props } = instance;
    // A `Pressable` may compute its style from its state.
    const style = flatten(typeof props.style === "function"
      ? props.style({ pressed: false })
      : props.style);
    // Tabs that are mounted but not shown.
    if (props["aria-hidden"] === true || style.display === "none") return null;
    const mapped = layout(style);
    const label = props.accessibilityLabel ?? props["aria-label"];
    if (typeof label === "string") mapped.label = label;
    const role = String(props.accessibilityRole ?? props.role).replace("tablist", "tab_list");
    if (ROLES.has(role)) mapped.role = role;
    if (typeof props.onPress === "function" && !props.disabled) {
      mapped.on_press = true;
      presses.set(instance.id, props.onPress as () => void);
    } else {
      presses.delete(instance.id);
    }
    const base = { id: instance.id, key: null, props: mapped };
    if (type === "TextInput" && inputs) {
      mapped.input = field(inputs, instance.id, props);
      return { ...base, kind: "text" };
    }
    if (type === "Icon") {
      Object.assign(mapped, { text: props.glyph, icon: props.icon });
      return { ...base, kind: "text" };
    }
    if (type === "Text" || type === "TextInput") {
      const runs = spans(instance, {});
      let text = runs.map((run) => run.text).join("");
      if (type === "TextInput") text = String(props.value || props.placeholder || "");
      // Inter has no ballot boxes; the nearest shapes it has.
      text = text.replace(/\u2611/g, "\u2713").replace(/\u2610/g, "\u25a1");
      const upper = style.textTransform === "uppercase";
      mapped.text = upper ? text.toUpperCase() : text;
      if (runs.some((run) => run.color || run.fill)) mapped.spans = runs;
      if (props.numberOfLines === 1) mapped.truncate = true;
      if (props.numberOfLines) mapped.max_lines = props.numberOfLines;
      const text_ = { ...base, kind: "text" as const };
      if (!SIDES.some((side) => mapped[`border_${side.toLowerCase()}`])) return text_;
      // Hosts draw borders on boxes only, so a bordered text goes in one.
      const { text: _text, spans: _spans, ...box } = mapped;
      return { id: instance.id + 4_000_000_000, kind: "col", key: null, props: box, children: [text_] };
    }
    const children = instance.children
      .filter((child): child is Instance => !isTextLeaf(child))
      .map(encode)
      .filter((child) => child !== null);
    if (type !== "ScrollView") {
      const kind = style.flexDirection === "row" ? "row" : "col";
      if (style.overflow === "hidden" && style.height === 0) mapped.hidden = true;
      return { ...base, kind, children };
    }
    mapped.scroll = props.horizontal ? "horizontal" : "vertical";
    const inner = layout(flatten(props.contentContainerStyle));
    if (!props.horizontal) mapped.grow = 1;
    return {
      ...base,
      kind: "col",
      // Real ids stay far below this offset.
      children: [{ id: instance.id + 1_000_000_000, kind: "col", key: null, props: inner, children }],
    };
  }
  return encode;
}
