// Finds the real address of a GitHub attachment. Only attachment URLs are accepted, every hop is
// checked, and the token is sent to github.com alone.
import { ASSET_KINDS, assetKindOf, isAssetUrl, sendsToken } from "../domain/artifact.ts";

const HOPS = 3;

export interface Asset {
  readonly url: string;
  readonly kind: "image" | "video";
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function resolveAsset(
  start: string,
  token: string,
  fetcher: Fetch = fetch,
): Promise<Asset | null> {
  let url = start;
  for (let hop = 0; hop <= HOPS; hop++) {
    if (!isAssetUrl(url)) return null;
    // One byte is enough to learn the type and size.
    const headers: Record<string, string> = { Accept: "*/*", Range: "bytes=0-0" };
    if (sendsToken(url)) headers.Authorization = `Bearer ${token}`;
    const response = await fetcher(url, { headers, redirect: "manual" });
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url).toString();
      continue;
    }
    const kind = assetKindOf(response.headers.get("content-type") ?? "");
    const size = Number(response.headers.get("content-range")?.split("/")[1] ?? 0);
    if (!response.ok || kind === null || size > ASSET_KINDS[kind].maxBytes) return null;
    return { url, kind };
  }
  return null;
}
