// Records a voice note and turns it into text with the user's OpenAI key. The recording is held
// only until it has been transcribed or discarded.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { reachedLimit, pushLevel } from "../domain/voice.ts";
import type { VoiceFailureCode } from "../domain/transcribe.ts";
import { transcribe, VoiceFailure } from "../openai/transcribe.ts";
import { deleteRecording, readRecording, webMimeType } from "../platform/recording";
import { holdVoice } from "./voiceLock.ts";

export type Phase = "idle" | "recording" | "transcribing" | "error";

export interface VoiceState {
  readonly phase: Phase;
  readonly seconds: number;
  readonly levels: readonly number[];
  readonly error: VoiceFailureCode | null;
  readonly canRetry: boolean;
}

const IDLE: VoiceState = { phase: "idle", seconds: 0, levels: [], error: null, canRetry: false };

// Decibels (−60 to 0) to a 0 to 1 bar height.
const levelOf = (decibels: number | undefined) =>
  Math.min(1, Math.max(0, ((decibels ?? -60) + 60) / 60));

export function useVoiceNote(
  apiKey: string,
  prompt: string,
  onText: (text: string, seconds: number) => void,
  // False while the comment's own screen is hidden. A recording then stops and is turned into text
  // in its draft, so the microphone never stays live off screen.
  live = true,
) {
  const [options] = useState(() => ({
    ...RecordingPresets.HIGH_QUALITY,
    numberOfChannels: 1,
    bitRate: 64000,
    isMeteringEnabled: true,
    web: { mimeType: webMimeType(), bitsPerSecond: 64000 },
  }));
  const recorder = useAudioRecorder(options);
  const status = useAudioRecorderState(recorder, 100);
  const [state, setState] = useState(IDLE);
  const held = useRef<{ uri: string; seconds: number } | null>(null);
  // Bumped by discard and unmount, so a late answer inserts nothing.
  const run = useRef(0);
  const recording = useRef(false);
  const seconds = Math.floor(status.durationMillis / 1000);

  const release = () => {
    if (held.current) deleteRecording(held.current.uri);
    held.current = null;
  };

  const send = async () => {
    const take = held.current;
    if (!take) return;
    const attempt = ++run.current;
    setState({ ...IDLE, phase: "transcribing", seconds: take.seconds });
    try {
      const text = await transcribe(apiKey, await readRecording(take.uri), prompt);
      if (attempt !== run.current) return;
      release();
      if (text === "") {
        setState({ ...IDLE, phase: "error", error: "no_speech", seconds: take.seconds });
        return;
      }
      setState(IDLE);
      onText(text, take.seconds);
    } catch (error) {
      if (attempt !== run.current) return;
      const code = error instanceof VoiceFailure ? error.code : "network";
      if (code === "too_large" || code === "unsupported_type") release();
      setState({
        ...IDLE,
        phase: "error",
        error: code,
        seconds: take.seconds,
        canRetry: held.current !== null,
      });
    }
  };

  const finish = async (keep: boolean) => {
    if (!recording.current) return;
    recording.current = false;
    // Cancel or leaving the composer while the recorder stops must still drop the audio.
    const attempt = run.current;
    const took = Math.round(recorder.currentTime || seconds);
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    const uri = recorder.uri;
    if (!keep || attempt !== run.current) {
      if (uri) deleteRecording(uri);
      return;
    }
    if (!uri) {
      setState({ ...IDLE, phase: "error", error: "empty" });
      return;
    }
    held.current = { uri, seconds: took };
    await send();
  };

  const start = async () => {
    if (recording.current || state.phase === "transcribing") return;
    if (apiKey === "") {
      setState({ ...IDLE, phase: "error", error: "disabled" });
      return;
    }
    release();
    const attempt = ++run.current;
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new VoiceFailure("permission");
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      if (attempt !== run.current) return;
      recorder.record();
      recording.current = true;
      setState({ ...IDLE, phase: "recording" });
    } catch (error) {
      const code =
        error instanceof VoiceFailure
          ? error.code
          : (error as { name?: string })?.name === "NotAllowedError"
            ? "permission"
            : "unsupported";
      setState({ ...IDLE, phase: "error", error: code });
    }
  };

  const discard = () => {
    run.current += 1;
    void finish(false);
    release();
    setState(IDLE);
  };

  useEffect(() => {
    if (state.phase !== "recording") return;
    setState((previous) => ({
      ...previous,
      seconds,
      levels: pushLevel(previous.levels, levelOf(status.metering)),
    }));
    if (reachedLimit(seconds)) void finish(true);
  }, [status.durationMillis]);

  useEffect(() => {
    holdVoice(state.phase === "recording" || state.phase === "transcribing");
  }, [state.phase]);

  useEffect(() => {
    if (!live && recording.current) void finish(true);
  }, [live]);

  // Leaving the composer releases the microphone and the audio.
  useEffect(
    () => () => {
      run.current += 1;
      holdVoice(false);
      if (recording.current) {
        recording.current = false;
        void recorder.stop().catch(() => undefined);
      }
      release();
    },
    [],
  );

  return { state, start, stop: () => void finish(true), discard, retry: () => void send() };
}
