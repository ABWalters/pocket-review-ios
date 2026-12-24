// The GitHub token, the OpenAI key, extra repositories and trusted authors.
import { useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { parseLogins } from "../domain/artifact.ts";
import { useApp } from "../state/app.tsx";
import { navigate } from "../state/router";
import type { SecretName } from "../storage/secrets";
import { Button, Field, IconButton, openUrl, type } from "../ui/common.tsx";
import { c, gutter } from "../ui/theme.ts";

const STORED =
  (Platform.OS as string) === "linux"
    ? "Kept in the desktop keyring, or in a file only you can read, on this computer only."
    : Platform.OS === "web"
    ? "Kept in this browser's local storage, unencrypted. Anyone with this browser profile, or any script on this site, can read it. Use a token with a short expiry."
    : "Kept in the iOS Keychain on this device only.";

export function SettingsScreen() {
  const app = useApp();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{ width: "100%", maxWidth: 680, alignSelf: "center", padding: gutter, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 60, gap: 24 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <IconButton label="Back to pull requests" onPress={() => navigate("#/")}>
          <ArrowLeft size={20} color={c.fg2} />
        </IconButton>
        <Text role="heading" style={type.heading}>Settings</Text>
      </View>
      <Secret
        name="github-token"
        title="GitHub token"
        set={!app.demo}
        hint={`A fine-grained token with read-only access: Pull requests, Contents and Commit statuses. It is sent only to api.github.com and GitHub attachment addresses. ${STORED}`}
      >
        <Button label="Create a token on GitHub ↗" kind="plain" onPress={() => openUrl("https://github.com/settings/personal-access-tokens/new")} style={{ alignSelf: "flex-start" }} />
      </Secret>
      {/* The desktop has no voice comments. */}
      {(Platform.OS as string) !== "linux" && (
        <Secret
          name="openai-key"
          title="OpenAI key, for voice comments"
          set={app.openaiKey !== ""}
          hint={`Optional. Audio and file names from the pull request are sent to api.openai.com only. ${STORED}`}
        />
      )}
      <ListSetting
        title="Also list these repositories"
        hint="owner/name, separated by commas. Their open pull requests always show."
        value={app.extraRepos}
        parse={(text) => text.split(",").map((r) => r.trim()).filter((r) => /^[\w.-]+\/[\w.-]+$/.test(r))}
        onSave={(value) => app.setList("extraRepos", value)}
      />
      <ListSetting
        title="Trusted HTML authors"
        hint="GitHub logins, separated by commas. Their HTML artifacts open without the warning screen."
        value={app.trusted}
        parse={(text) => [...parseLogins(text)]}
        onSave={(value) => app.setList("trusted", value)}
      />
    </ScrollView>
  );
}

function Secret({
  name,
  title,
  hint,
  set,
  children,
}: {
  name: SecretName;
  title: string;
  hint: string;
  set: boolean;
  children?: React.ReactNode;
}) {
  const { setSecret } = useApp();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState("");
  const store = (next: string) =>
    setSecret(name, next).then(
      () => {
        setValue("");
        setStatus(next ? "Saved." : "Removed.");
      },
      () => setStatus("Could not save it on this device."),
    );
  return (
    <View style={{ gap: 8 }}>
      <Text style={type.subhead}>{title}</Text>
      <Text style={type.small}>{hint}</Text>
      {children}
      <Field
        secureTextEntry
        textContentType="none"
        autoComplete="off"
        accessibilityLabel={title}
        placeholder={set ? "Saved. Paste a new one to replace it" : "Paste here"}
        value={value}
        onChangeText={setValue}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Button label="Save" kind="primary" disabled={value.trim() === ""} onPress={() => void store(value.trim())} accessibilityLabel={`Save ${title}`} />
        {set && <Button label="Remove" onPress={() => void store("")} accessibilityLabel={`Remove ${title}`} />}
        <Text role="status" style={type.small}>{status}</Text>
      </View>
    </View>
  );
}

function ListSetting({
  title,
  hint,
  value,
  parse,
  onSave,
}: {
  title: string;
  hint: string;
  value: readonly string[];
  parse: (text: string) => string[];
  onSave: (value: string[]) => void;
}) {
  const [text, setText] = useState(value.join(", "));
  const commit = () => {
    const next = parse(text);
    setText(next.join(", "));
    onSave(next);
  };
  return (
    <View style={{ gap: 8 }}>
      <Text style={type.subhead}>{title}</Text>
      <Text style={type.small}>{hint}</Text>
      <Field accessibilityLabel={title} value={text} onChangeText={setText} onBlur={commit} onSubmitEditing={commit} />
    </View>
  );
}
