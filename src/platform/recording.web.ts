// In a browser a recording is a blob address; releasing it drops the audio.
import { fileNameFor } from "../domain/transcribe.ts";
import { pickMimeType } from "../domain/voice.ts";
import type { Recording } from "../openai/transcribe.ts";

export const webMimeType = (): string | undefined =>
  typeof MediaRecorder === "undefined"
    ? undefined
    : pickMimeType((type) => MediaRecorder.isTypeSupported(type));

export async function readRecording(uri: string): Promise<Recording> {
  const blob = await (await fetch(uri)).blob();
  return { blob, name: fileNameFor(blob.type) };
}

export function deleteRecording(uri: string): void {
  URL.revokeObjectURL(uri);
}
