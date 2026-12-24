// One pull request, saved copy first. It is read again when it opens or comes back and is a
// minute old; the files are downloaded again only when its commits moved.
import { parsePullRequestId, type PullRequest } from "../../domain/pull-request.ts";
import { shouldRefresh } from "../../domain/refresh.ts";
import { useApp } from "../../state/app.tsx";
import { useLoad, useOnReturn } from "../../state/query.ts";

export function usePull(id: string) {
  const app = useApp();
  const ref = parsePullRequestId(id);
  const pull = useLoad<PullRequest>(
    "pull",
    id,
    (held) => (ref ? app.source.getPull(ref, held) : Promise.reject(new Error("Bad address"))),
    { save: true },
  );
  useOnReturn(() => {
    if (pull.data === undefined) return;
    const { loadedAt, loading } = pull;
    if (shouldRefresh({ now: Date.now(), loadedAt, loading, pausedUntil: undefined })) pull.reload();
  });
  return pull;
}
