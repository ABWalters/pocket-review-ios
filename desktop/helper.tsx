// First, before React loads.
import "./quickjs/prelude.ts";
import React from "react";
import Reconciler from "react-reconciler";
import { DefaultEventPriority } from "react-reconciler/constants";
import { DesktopApp } from "./entry.tsx";
import { receive, send as write } from "./quickjs/stdio.ts";
import { resize } from "./window-size.ts";
import { encoder, isTextLeaf } from "./encode.ts";
import type { Child, Inputs, Instance, Props, TextLeaf } from "./encode.ts";

type Container = { children: Instance[] };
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

let nextId = 1;
const presses = new Map<number, () => void>();
const inputs: Inputs = { props: new Map(), typed: new Map(), revs: new Map() };
const encode = encoder(presses, process.env.READTHROUGH_INPUTS ? inputs : undefined);
// The field typed in since the last blur.
let dirty: number | undefined;
let updatePriority = DefaultEventPriority;
const send = (payload: unknown) => write(JSON.stringify(payload));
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
    const instance = { id: nextId++, type, props, children: [] };
    // Refs: there is no layout to measure here, so every file card counts as near the screen
    // (drawn at once), none as scrolled past, and scrolling from React does nothing.
    return Object.assign(instance, {
      measureInWindow: (done: (x: number, y: number) => void) => done(0, 1000),
      scrollTo: () => undefined,
    });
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

type Handler = ((value?: string) => void) | undefined;

// Each handler sees the screen as the one before it left it.
function call(handler: unknown, value?: string): void {
  (handler as Handler)?.(value);
  reconciler.flushSyncWork();
}

// The hosts report no focus changes, so a field blurs when something else is pressed.
function blur(): void {
  if (dirty === undefined) return;
  const props = inputs.props.get(dirty);
  dirty = undefined;
  call(props?.onBlur);
}

receive((line) => {
  let event: { type?: string; id?: number; text?: string; width?: number; height?: number };
  try {
    event = JSON.parse(line) as typeof event;
  } catch {
    return;
  }
  const { type, id } = event;
  if (type === "press" && typeof id === "number") {
    blur();
    presses.get(id)?.();
  }
  if (type === "change" && typeof id === "number" && typeof event.text === "string") {
    dirty = id;
    inputs.typed.set(id, event.text);
    call(inputs.props.get(id)?.onChangeText, event.text);
  }
  if (type === "submit" && typeof id === "number") call(inputs.props.get(id)?.onSubmitEditing);
  if (type === "resize" && event.width && event.height) resize(event.width, event.height);
});
