// Copy to the clipboard, and the system share sheet as the fallback.
import * as Clipboard from "expo-clipboard";
import { Share } from "react-native";

export async function copyText(text: string): Promise<boolean> {
  try {
    return await Clipboard.setStringAsync(text);
  } catch {
    return false;
  }
}

export async function shareText(text: string): Promise<boolean> {
  try {
    await Share.share({ message: text });
    return true;
  } catch {
    return false;
  }
}
