// The GitHub token and OpenAI key. On iOS they live in the Keychain, readable only while the
// device is unlocked and never restored to another device.
import * as SecureStore from "expo-secure-store";

export type SecretName = "github-token" | "openai-key";

const OPTIONS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export const readSecret = (name: SecretName): Promise<string | null> =>
  SecureStore.getItemAsync(name, OPTIONS);

export const writeSecret = (name: SecretName, value: string): Promise<void> =>
  value === ""
    ? SecureStore.deleteItemAsync(name, OPTIONS)
    : SecureStore.setItemAsync(name, value, OPTIONS);
