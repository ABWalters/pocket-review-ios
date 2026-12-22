import { Alert } from "react-native";

export function confirmDiscard(message: string, discard: () => void): void {
  Alert.alert(message, undefined, [
    { text: "Keep", style: "cancel" },
    { text: "Discard", style: "destructive", onPress: discard },
  ]);
}
