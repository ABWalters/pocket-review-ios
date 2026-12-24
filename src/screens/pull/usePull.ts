// One pull request, saved copy first. It is read again when it opens or comes back and is a
// minute old; the files are downloaded again only when its commits moved.
import { useEffect } from "react";
import { parsePullRequestId, type PullRequest } from "../../domain/pull-request.ts";
import { shouldRefresh } from "../../domain/refresh.ts";
import { useAppActive } from "../../state/app-active";
import { useApp, useKeep } from "../../state/app.tsx";
import { useResource } from "../../state/resource.ts";
import { useScreenFocus } from "../../state/screen-focus";

export function usePull(id: string) {
  const app = useApp();
  const ref = parsePullRequestId(id);
  const pull = useResource<PullRequest>(
    app.source,
    `pull:${id}`,
    (held) => (ref ? app.source.getPull(ref, held) : Promise.reject(new Error("Bad address"))),
    useKeep(`pull:${id}`),
  );
  const refreshIfStale = () => {
    if (pull.data === undefined) return;
    const { loadedAt, loading } = pull;
    if (shouldRefresh({ now: Date.now(), loadedAt, loading, pausedUntil: undefined })) pull.reload();
  };
  useEffect(refreshIfStale, [id]);
  useScreenFocus(refreshIfStale);
  useAppActive(refreshIfStale);
  return pull;
}
