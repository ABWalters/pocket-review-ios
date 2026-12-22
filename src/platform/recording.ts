// Turns a finished recording into the upload, and deletes it: audio is not kept.
import { File } from "expo-file-system";
import { fileNameFor } from "../domain/transcribe.ts";
import type { Recording } from "../openai/transcribe.ts";

export const webMimeType = (): string | undefined => undefined;

export async function readRecording(uri: string): Promise<Recording> {
  const file = new File(uri);
  return { blob: file, name: fileNameFor("audio/mp4") };
}

export function deleteRecording(uri: string): void {
  try {
    new File(uri).delete();
  } catch {
    // Already gone. iOS also clears the cache folder itself.
  }
}
