import React from "react";
import Reconciler from "react-reconciler";
import { DefaultEventPriority } from "react-reconciler/constants";
import { createInterface } from "node:readline";
import { DesktopApp } from "./entry.tsx";

type Props = Record<string, unknown>;
type TextLeaf = { text: string };
type Instance = {
  id: number;
  type: string;
  props: Props;
  children: Array<Instance | TextLeaf>;
};
type Container = { children: Instance[] };
type Child = Instance | TextLeaf;
type HostConfig = Reconciler.HostConfig<
  string,
  Props,
  Container,
  Instance,
  TextLeaf,
  never,
  never,
  never,
  never,
  Instance,
  Record<string, never>,
  never,
  ReturnType<typeof setTimeout>,
  number,
  never,
  never,
  never,
  never,
  unknown,
  unknown
>;
type SupportedHostConfig = Pick<
  HostConfig,
  | "rendererVersion"
  | "rendererPackageName"
  | "extraDevToolsConfig"
  | "getRootHostContext"
  | "getChildHostContext"
  | "supportsMutation"
  | "supportsPersistence"
  | "supportsHydration"
  | "createInstance"
  | "createTextInstance"
  | "appendInitialChild"
  | "appendChild"
  | "appendChildToContainer"
  | "insertBefore"
  | "insertInContainerBefore"
  | "removeChild"
  | "removeChildFromContainer"
  | "clearContainer"
  | "commitUpdate"
  | "commitTextUpdate"
  | "finalizeInitialChildren"
  | "shouldSetTextContent"
  | "prepareForCommit"
  | "resetAfterCommit"
  | "getPublicInstance"
  | "getCurrentUpdatePriority"
  | "setCurrentUpdatePriority"
  | "resolveUpdatePriority"
  | "resolveEventType"
  | "resolveEventTimeStamp"
  | "trackSchedulerEvent"
  | "scheduleTimeout"
  | "cancelTimeout"
  | "noTimeout"
  | "isPrimaryRenderer"
  | "supportsMicrotasks"
  | "scheduleMicrotask"
  | "detachDeletedInstance"
>;

const isTextLeaf = (child: Child): child is TextLeaf => "text" in child;

let nextId = 1;
const presses = new Map<number, () => void>();
let updatePriority = DefaultEventPriority;
const send = (payload: unknown) => {
  if (!process.stdout.destroyed) process.stdout.write(`${JSON.stringify(payload)}\n`);
};
const host = {
  rendererVersion: "19.3.0",
  rendererPackageName: "readthrough-rune",
  extraDevToolsConfig: null,
  getRootHostContext: () => ({}),
  getChildHostContext: () => ({}),
  supportsMutation: true,
  supportsPersistence: false,
  supportsHydration: false,
  createInstance(type: string, props: Props): Instance {
    return {
      id: nextId++,
      type,
      props,
      children: [],
    };
  },
  createTextInstance(text: string): TextLeaf {
    return { text };
  },
  appendInitialChild(parent: Instance, child: Child) {
    parent.children.push(child);
  },
  appendChild(parent: Instance | Container, child: Child) {
    if ("id" in parent) {
      parent.children.push(child);
    } else if (!isTextLeaf(child)) {
      parent.children.push(child);
    }
  },
  appendChildToContainer(container: Container, child: Child) {
    if (isTextLeaf(child)) return;
    container.children.push(child);
  },
  insertBefore(parent: Instance, child: Child, before: Child) {
    parent.children.splice(parent.children.indexOf(before), 0, child);
  },
  insertInContainerBefore(container: Container, child: Child, before: Instance) {
    if (isTextLeaf(child)) return;
    container.children.splice(container.children.indexOf(before), 0, child);
  },
  removeChild(parent: Instance | Container, child: Instance) {
    const index = parent.children.indexOf(child);
    if (index >= 0) parent.children.splice(index, 1);
    presses.delete(child.id);
  },
  removeChildFromContainer(container: Container, child: Instance) {
    const index = container.children.indexOf(child);
    if (index >= 0) container.children.splice(index, 1);
    presses.delete(child.id);
  },
  clearContainer(container: Container) {
    container.children = [];
  },
  commitUpdate(instance: Instance, _type: string, _old: Props, next: Props) {
    instance.props = next;
  },
  commitTextUpdate(instance: TextLeaf, _oldText: string, newText: string) {
    instance.text = newText;
  },
  finalizeInitialChildren: () => false,
  shouldSetTextContent: () => false,
  prepareForCommit: () => null,
  resetAfterCommit(container: Container) {
    const child = container.children[0];
    const tree = child ? encode(child) : null;
    if (tree) send({ cmd: "replace_tree", tree });
  },
  getPublicInstance: (instance: Instance) => instance,
  getCurrentUpdatePriority: () => updatePriority,
  setCurrentUpdatePriority(priority: number) {
    updatePriority = priority;
  },
  resolveUpdatePriority: () => DefaultEventPriority,
  resolveEventType: () => null,
  resolveEventTimeStamp: () => -1.1,
  trackSchedulerEvent() {},
  scheduleTimeout: setTimeout,
  cancelTimeout: clearTimeout,
  noTimeout: -1,
  isPrimaryRenderer: false,
  supportsMicrotasks: true,
  scheduleMicrotask: queueMicrotask,
  detachDeletedInstance() {},
} satisfies SupportedHostConfig;

function flattenStyle(style: unknown): Props {
  if (!style || typeof style !== "object") return {};
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flattenStyle));
  return style as Props;
}

function encode(instance: Instance): unknown {
  const { type, props } = instance;
  const style = flattenStyle(props.style);
  const kind = type === "Text" ? "text" :
    type === "ScrollView" || style.flexDirection !== "row" ? "col" : "row";
  const mapped: Props = {};
  const numeric: Record<string, string> = {
    width: "w", height: "h", minWidth: "min_w", maxWidth: "max_w",
    minHeight: "min_h", maxHeight: "max_h", flexGrow: "grow", flexShrink: "shrink",
    padding: "pad", paddingHorizontal: "px", paddingVertical: "py", paddingTop: "pt",
    paddingRight: "pr", paddingBottom: "pb", paddingLeft: "pl", marginTop: "mt",
    marginRight: "mr", marginBottom: "mb", marginLeft: "ml", gap: "gap",
    borderRadius: "radius", borderWidth: "border_width", fontSize: "font_size",
    lineHeight: "line_height", letterSpacing: "tracking",
  };
  for (const [source, target] of Object.entries(numeric)) {
    const value = style[source];
    if (typeof value === "number") mapped[target] = value;
    if (value === "100%") mapped[`${target}_full`] = true;
  }
  if (style.flex === 1) mapped.grow = 1;
  if (typeof style.backgroundColor === "string") mapped.fill = style.backgroundColor;
  if (typeof style.borderColor === "string") mapped.border_color = style.borderColor;
  if (typeof style.color === "string") mapped.color = style.color;
  if (style.fontFamily) mapped.mono = String(style.fontFamily).toLowerCase().includes("mono");
  if (typeof style.fontWeight === "string" || typeof style.fontWeight === "number") {
    mapped.font_weight = Number(style.fontWeight) || 400;
  }
  if (style.alignItems) {
    const align = String(style.alignItems);
    mapped.align_items = align === "flex-start" ? "start" : align === "flex-end" ? "end" : align;
  }
  if (style.justifyContent) {
    const value = String(style.justifyContent);
    mapped.justify = value === "space-between" ? "between" : value === "flex-start" ? "start" :
      value === "flex-end" ? "end" : value;
  }
  if (type === "ScrollView") mapped.scroll = "vertical";
  const label = props.accessibilityLabel ?? props["aria-label"];
  if (typeof label === "string") mapped.label = label;
  if (props.accessibilityRole) {
    mapped.role = String(props.accessibilityRole).replace("-", "_");
  }
  const text = instance.children.map((child) =>
    isTextLeaf(child) ? child.text : child.type === "Text" ? textContent(child) : "",
  ).join("");
  if (type === "Text") {
    mapped.text = text;
    if (props.numberOfLines === 1) mapped.truncate = true;
    if (props.numberOfLines) mapped.max_lines = props.numberOfLines;
  }
  if (typeof props.onPress === "function") {
    mapped.on_press = true;
    presses.set(instance.id, props.onPress as () => void);
  } else {
    presses.delete(instance.id);
  }
  return {
    id: instance.id,
    kind,
    key: null,
    props: mapped,
    ...(type === "Text" ? {} : {
      children: instance.children
        .filter((child): child is Instance => !isTextLeaf(child))
        .map(encode),
    }),
  };
}

function textContent(instance: Instance): string {
  return instance.children.map((child) =>
    isTextLeaf(child) ? child.text : child.type === "Text" ? textContent(child) : "",
  ).join("");
}

// The full DefinitelyTyped config includes unsupported browser/experimental hooks.
const reconciler = Reconciler(host as unknown as HostConfig);
const container: Container = { children: [] };
const root = reconciler.createContainer(
  container,
  0,
  null,
  false,
  null,
  "",
  console.error,
  console.error,
  console.error,
  () => undefined,
  null,
);
reconciler.updateContainer(<DesktopApp />, root, null, () => undefined);

async function receive() {
  for await (const line of createInterface({ input: process.stdin })) {
    let event: { type?: string; id?: number };
    try {
      event = JSON.parse(line) as typeof event;
    } catch {
      continue;
    }
    if (event.type === "press" && typeof event.id === "number") presses.get(event.id)?.();
  }
}

void receive();
