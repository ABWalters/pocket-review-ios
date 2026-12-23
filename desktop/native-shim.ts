import React from "react";
import { WINDOW } from "./encode.ts";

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
export const Linking = { openURL: () => undefined };
export const StyleSheet = { create: <T,>(styles: T): T => styles };
export const useWindowDimensions = () => ({ ...WINDOW, scale: 1, fontScale: 1 });

export default React;
