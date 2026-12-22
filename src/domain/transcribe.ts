// Voice note limits, audio types and failure codes. Audio goes straight to OpenAI and is not kept.

// A recording stops itself at this length. Larger files are refused before upload.
export const MAX_AUDIO_SECONDS = 120;
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

// Base types accepted, without codec parameters. iOS Safari records audio/mp4.
const EXTENSIONS: Readonly<Record<string, string>> = {
  "audio/mp4": "m4a",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/mpeg": "mp3",
};

// "audio/webm;codecs=opus" becomes "audio/webm".
export function audioBaseType(mime: string): string {
  return (mime.split(";")[0] ?? "").trim().toLowerCase();
}

export function isAudioType(mime: string): boolean {
  return Object.hasOwn(EXTENSIONS, audioBaseType(mime));
}

// The upload is named from its type. OpenAI reads the extension to pick a decoder.
export function fileNameFor(mime: string): string {
  return `voice.${EXTENSIONS[audioBaseType(mime)] ?? "bin"}`;
}

// "disabled" means no key; "network" no answer from OpenAI; "permission" and "unsupported" come from
// the device's microphone; "no_speech" is an empty result.
export type VoiceFailureCode =
  | "disabled"
  | "too_large"
  | "unsupported_type"
  | "rate_limited"
  | "bad_key"
  | "upstream"
  | "network"
  | "permission"
  | "unsupported"
  | "empty"
  | "no_speech";
