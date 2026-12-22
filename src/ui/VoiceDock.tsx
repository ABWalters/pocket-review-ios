// The panel at the bottom while recording, transcribing or showing a voice error.
import { ActivityIndicator, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Square, X } from "lucide-react-native";
import { clockText } from "../domain/voice.ts";
import { MAX_AUDIO_SECONDS } from "../domain/transcribe.ts";
import { ACTION_LABEL, voiceErrorCopy, type VoiceAction } from "../domain/voice-copy.ts";
import { Button, IconButton, type } from "./common.tsx";
import { shadow } from "./shadow.ts";
import { c } from "./theme.ts";
import type { useVoiceNote } from "./useVoiceNote.ts";

export function VoiceDock({ voice }: { voice: ReturnType<typeof useVoiceNote> }) {
  const insets = useSafeAreaInsets();
  const { state } = voice;
  if (state.phase === "idle") return null;
  const error = state.error ? voiceErrorCopy(state.error, state.seconds, state.canRetry) : null;
  const act: Record<VoiceAction, () => void> = {
    retry: voice.retry,
    discard: voice.discard,
    dismiss: voice.discard,
  };
  return (
    <Modal transparent visible onRequestClose={voice.discard}>
      <View style={{ flex: 1, justifyContent: "flex-end", padding: 12, paddingBottom: insets.bottom + 12 }}>
        <View
          role="region"
          aria-label="Recording a voice comment"
          style={[
            { width: "100%", maxWidth: 656, alignSelf: "center", gap: 10, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: c.line, backgroundColor: c.bg },
            shadow(8, 28, 0.12),
          ]}
        >
          {state.phase === "recording" && (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <IconButton label="Discard recording" onPress={voice.discard}>
                  <X size={20} color={c.fg2} />
                </IconButton>
                <Text style={type.meta}>
                  {clockText(state.seconds)} of {clockText(MAX_AUDIO_SECONDS)}
                </Text>
                <View style={{ flex: 1, height: 32, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 2, overflow: "hidden" }}>
                  {state.levels.map((level, index) => (
                    <View key={index} style={{ width: 3, height: 3 + level * 28, borderRadius: 2, backgroundColor: c.fg }} />
                  ))}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Stop and transcribe"
                  onPress={voice.stop}
                  style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: c.btn, alignItems: "center", justifyContent: "center" }}
                >
                  <Square size={20} color={c.btnText} fill={c.btnText} />
                </Pressable>
              </View>
              <Text style={type.small}>Audio goes from this device to OpenAI to become text. It is not kept.</Text>
            </>
          )}
          {state.phase === "transcribing" && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <ActivityIndicator color={c.fg} />
              <Text style={[type.body, { flex: 1 }]}>
                Turning {clockText(state.seconds)} of audio into text…
              </Text>
              <Button label="Cancel" onPress={voice.discard} />
            </View>
          )}
          {error && (
            <View role="alert" style={{ gap: 8 }}>
              <Text style={type.subhead}>{error.title}</Text>
              <Text style={[type.body, { color: c.muted }]}>{error.body}</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {error.actions.map((action) => (
                  <Button key={action} label={ACTION_LABEL[action]} onPress={act[action]} />
                ))}
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
