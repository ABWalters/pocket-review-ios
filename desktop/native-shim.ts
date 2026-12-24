import React from "react";
import * as os from "qjs:os";

export const View = "View";
export const Text = "Text";
export const Pressable = "Pressable";
export const ScrollView = "ScrollView";
export const RefreshControl = "View";
export const Modal = "View";
export const KeyboardAvoidingView = "View";
export const TextInput = "TextInput";
export const Keyboard = {
  dismiss: () => undefined,
  addListener: () => ({ remove: () => undefined }),
};
export const Alert = { alert: () => undefined };
export const ActivityIndicator = "View";
export const Image = "Text";
export const Switch = "Pressable";
export const Share = { share: async () => undefined };
export const PixelRatio = { get: () => 1 };
export const NativeModules = {};
export const NativeEventEmitter = class {
  addListener() { return { remove: () => undefined }; }
};
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => ({}) };
export const AssetRegistry = { getAssetByID: () => null };
export const AppRegistry = { registerComponent: () => undefined };
export const LogBox = { ignoreLogs: () => undefined };
export const Platform = { OS: "linux", select: <T,>(value: { default?: T; web?: T; ios?: T; android?: T }): T | undefined => value.default };
// The system browser. Its output goes to stderr, as stdout carries the protocol.
export const Linking = {
  openURL: (url: string) => void os.exec(["xdg-open", url], { block: false, stdout: 2 }),
};
export const StyleSheet = { create: <T,>(styles: T): T => styles };
export { useWindowDimensions } from "./window-size.ts";

export default React;
