// Pure helpers for voice notes: which audio type to record, how times read, where dictated text
// goes, and the level for the meter. No browser APIs here, so these run under the node test setup.
import { MAX_AUDIO_SECONDS } from "./transcribe.ts";

// Preferred first. iOS Safari records audio/mp4; Chromium and Firefox record webm or ogg.
export const MIME_CANDIDATES = [
  "audio/mp4",
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
] as const;

// The first type the browser says it can record. Undefined lets the browser pick its own.
export function pickMimeType(supports: (mime: string) => boolean): string | undefined {
  return MIME_CANDIDATES.find((mime) => supports(mime));
}

// "0:07": minutes, then seconds with two digits.
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function fromVoiceLabel(seconds: number): string {
  return `From voice, ${clockText(seconds)}`;
}

// True once the recording has reached the two-minute cap, which stops it.
export function reachedLimit(elapsedSeconds: number): boolean {
  return elapsedSeconds >= MAX_AUDIO_SECONDS;
}

export interface Insertion {
  // The whole new text box value.
  readonly value: string;
  // The range the dictated text now covers, for the light shading.
  readonly from: number;
  readonly to: number;
}

// Puts dictated text where the caret was, replacing any selection. A space keeps it apart from a
// word on either side. Punctuation and existing spaces are left as they are.
export function insertAtCursor(
  value: string,
  start: number,
  end: number,
  dictated: string,
): Insertion {
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before !== "" && !/\s$/.test(before) ? " " : "";
  const trail = /^[\p{L}\p{N}]/u.test(after) ? " " : "";
  const from = start + lead.length;
  return {
    value: `${before}${lead}${dictated}${trail}${after}`,
    from,
    to: from + dictated.length,
  };
}

// A 0 to 1 level from one block of time-domain samples (bytes centred on 128).
export function levelFrom(samples: Uint8Array): number {
  if (samples.length === 0) {
    return 0;
  }
  let sum = 0;
  for (const sample of samples) {
    const centred = (sample - 128) / 128;
    sum += centred * centred;
  }
  const rms = Math.sqrt(sum / samples.length);
  return Math.min(1, rms * 3);
}

// Keeps the most recent `size` levels, oldest first, for the bars.
export function pushLevel(history: readonly number[], level: number, size = 24): number[] {
  const next = [...history, level];
  return next.slice(Math.max(0, next.length - size));
}
