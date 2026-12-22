// Browsers have no Keychain. The token and key are kept in localStorage, unencrypted: any script
// running on this origin, or anyone with the browser profile, can read them. The app loads no
// third-party scripts, and HTML artifacts run in a sandbox with a separate origin.
export type SecretName = "github-token" | "openai-key";

const keyOf = (name: SecretName) => `pocket-review:secret:${name}`;

export const readSecret = async (name: SecretName): Promise<string | null> => {
  try {
    return window.localStorage.getItem(keyOf(name));
  } catch {
    return null;
  }
};

export const writeSecret = async (name: SecretName, value: string): Promise<void> => {
  if (value === "") {
    window.localStorage.removeItem(keyOf(name));
  } else {
    window.localStorage.setItem(keyOf(name), value);
  }
};
