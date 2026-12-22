// The words shown for voice-note failures. Each says what happened and the next step.
import type { VoiceFailureCode } from "./transcribe.ts";
import { clockText } from "./voice.ts";

export type VoiceAction = "retry" | "discard" | "dismiss";

export interface VoiceErrorCopy {
  readonly title: string;
  readonly body: string;
  readonly actions: readonly VoiceAction[];
}

// `canRetry` says the recording is still held, so Retry and Discard make sense. Otherwise the only
// way forward is to type the note.
export function voiceErrorCopy(
  code: VoiceFailureCode,
  seconds: number,
  canRetry: boolean,
): VoiceErrorCopy {
  const held = `Your ${clockText(seconds)} recording is kept until you retry or discard it.`;
  const typed: readonly VoiceAction[] = ["dismiss"];
  const copy: Record<VoiceFailureCode, Omit<VoiceErrorCopy, "actions">> = {
    permission: {
      title: "The microphone is blocked",
      body: "Allow the microphone for this app or site in your device settings, then try again.",
    },
    unsupported: {
      title: "This device can't record audio",
      body: "Type the comment instead.",
    },
    network: {
      title: "Couldn't reach OpenAI",
      body: held,
    },
    upstream: {
      title: "OpenAI couldn't turn it into text",
      body: `The speech service failed. ${held}`,
    },
    bad_key: {
      title: "OpenAI refused the key",
      body: `Check the OpenAI key in Settings. ${held}`,
    },
    rate_limited: {
      title: "Too many voice comments at once",
      body: `Wait a minute, then retry. ${held}`,
    },
    too_large: {
      title: "That recording is too long",
      body: "Recordings stop at two minutes. Record a shorter comment, or type it.",
    },
    unsupported_type: {
      title: "This audio format isn't supported",
      body: "Type the comment instead.",
    },
    empty: {
      title: "Nothing was recorded",
      body: "Try again, or type the comment instead.",
    },
    no_speech: {
      title: "No words found",
      body: "Try again a little closer to the phone, or type the comment instead.",
    },
    disabled: {
      title: "Voice comments are off",
      body: "Add an OpenAI key in Settings to turn them on.",
    },
  };
  const { title, body } = copy[code];
  return {
    title,
    body,
    actions: canRetry ? ["retry", "discard"] : typed,
  };
}

export const ACTION_LABEL: Record<VoiceAction, string> = {
  retry: "Retry",
  discard: "Discard",
  dismiss: "Type instead",
};
