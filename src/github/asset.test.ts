import { describe, expect, it } from "vitest";
import { resolveAsset } from "./asset.ts";

const START = "https://github.com/user-attachments/assets/a1";

function redirectingTo(target: string) {
  const sent: { url: string; auth: string | null }[] = [];
  const fetcher = async (url: string, init: RequestInit) => {
    sent.push({ url, auth: new Headers(init.headers).get("authorization") });
    return url === START
      ? new Response(null, { status: 302, headers: { location: target } })
      : new Response("x", { headers: { "content-type": "image/png" } });
  };
  return { sent, fetcher };
}

describe("attachments", () => {
  it("sends the token to github.com only", async () => {
    const target = "https://private-user-images.githubusercontent.com/1.png?jwt=x";
    const { sent, fetcher } = redirectingTo(target);
    expect(await resolveAsset(START, "t", fetcher)).toEqual({ url: target, kind: "image" });
    expect(sent.map((r) => r.auth)).toEqual(["Bearer t", null]);
  });

  it("refuses a redirect off GitHub without requesting it", async () => {
    const { sent, fetcher } = redirectingTo("https://example.com/1.png");
    expect(await resolveAsset(START, "t", fetcher)).toBeNull();
    expect(sent).toHaveLength(1);
  });
});
