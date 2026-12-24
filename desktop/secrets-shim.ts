// The GitHub token: in the desktop keyring through `secret-tool`, or, without a working one, in a
// file only the user can read. Voice comments are not on the desktop, so no OpenAI key is kept.
import { readPrivate, removePrivate, writePrivate } from "./quickjs/files.ts";
import { run } from "./quickjs/run.ts";
import { decodeUtf8 } from "./quickjs/utf8.ts";

const ATTRIBUTES = (name: string) => ["service", "readthrough", "account", name];

// A locked keyring may ask for its password; give up rather than hang.
const keyring = (args: string[], input?: string) =>
  run(["timeout", "60", "secret-tool", ...args], input);

async function fromKeyring(name: string): Promise<string | null> {
  const { code, out } = await keyring(["lookup", ...ATTRIBUTES(name)]);
  return code === 0 ? decodeUtf8(out).trim() || null : null;
}

// The file wins: it only exists when the newest token could not go into the keyring.
export const readSecret = async (name: string): Promise<string | null> =>
  readPrivate(name)?.trim() || fromKeyring(name);

export async function writeSecret(name: string, value: string): Promise<void> {
  if (name !== "github-token") {
    if (value) throw new Error("not supported on the desktop");
    return;
  }
  if (!value) {
    removePrivate(name);
    await keyring(["clear", ...ATTRIBUTES(name)]);
    if (await fromKeyring(name)) throw new Error("the keyring kept the token");
    return;
  }
  const label = "--label=Readthrough GitHub token";
  const { code } = await keyring(["store", label, ...ATTRIBUTES(name)], value);
  if (code === 0) removePrivate(name);
  else writePrivate(name, value);
}

export const WHEN_UNLOCKED_THIS_DEVICE_ONLY = "unused";
