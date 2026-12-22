// Speech to text, straight from the device to OpenAI with the user's own key. The request carries
// the audio, the model and a prompt of file and symbol names. Errors never carry the key.
import { MAX_AUDIO_BYTES, type VoiceFailureCode } from "../domain/transcribe.ts";

export const TRANSCRIBE_MODEL = "gpt-transcribe";
const ENDPOINT = "https://api.openai.com/v1/audio/transcriptions";
const TIMEOUT_MS = 60_000;

export class VoiceFailure extends Error {
  readonly code: VoiceFailureCode;

  constructor(code: VoiceFailureCode) {
    super(code);
    this.code = code;
  }
}

export interface Recording {
  // A File or Blob that FormData accepts on this platform.
  readonly blob: Blob;
  readonly name: string;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

function codeOf(status: number): VoiceFailureCode {
  if (status === 401 || status === 403) return "bad_key";
  if (status === 429) return "rate_limited";
  if (status === 413) return "too_large";
  return "upstream";
}

export async function transcribe(
  key: string,
  audio: Recording,
  prompt: string,
  fetcher: Fetch = fetch,
): Promise<string> {
  if (audio.blob.size > MAX_AUDIO_BYTES) {
    throw new VoiceFailure("too_large");
  }
  const form = new FormData();
  form.append("model", TRANSCRIBE_MODEL);
  form.append("prompt", prompt);
  form.append("file", audio.blob, audio.name);
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetcher(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: abort.signal,
    });
  } catch {
    throw new VoiceFailure("network");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    throw new VoiceFailure(codeOf(response.status));
  }
  const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== "string") {
    throw new VoiceFailure("upstream");
  }
  return body.text.trim();
}
