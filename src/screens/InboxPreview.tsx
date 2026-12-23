// Beside the inbox on a wide screen: the picked pull request's overview.
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { parsePullRequestId, type PullRequest } from "../domain/pull-request.ts";
import { pullHref } from "../domain/route.ts";
import { describeError } from "../github/source.ts";
import { useApp } from "../state/app.tsx";
import { askFolder } from "../state/intent.ts";
import { useResource } from "../state/resource.ts";
import { navigate } from "../state/router";
import { Notice, Skeleton } from "../ui/common.tsx";
import { useLayout } from "../ui/layout.ts";
import { Overview } from "./pull/Overview.tsx";
import { useReview } from "./pull/useReview.ts";

export function InboxPreview({ id }: { id: string }) {
  const app = useApp();
  const insets = useSafeAreaInsets();
  const ref = parsePullRequestId(id);
  const pull = useResource(app.source, `pull:${id}`, () =>
    ref ? app.source.getPull(ref) : Promise.reject(new Error("Bad address")),
  );
  const { wide } = useLayout();
  return (
    <ScrollView contentContainerStyle={{ width: "100%", maxWidth: wide ? 1080 : 680, alignSelf: "center", padding: 28, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 40 }}>
      {pull.data ? (
        <Loaded pull={pull.data} />
      ) : pull.error ? (
        <Notice title="Could not load this pull request" body={describeError(pull.error)} action="Try again" onAction={pull.reload} />
      ) : (
        <View><Skeleton rows={12} /></View>
      )}
    </ScrollView>
  );
}

function Loaded({ pull }: { pull: PullRequest }) {
  const review = useReview(pull);
  const { wide } = useLayout();
  const read = () => navigate(pullHref(pull.id, "changes"));
  return (
    <Overview
      review={review}
      columns={wide ? 2 : 1}
      onRead={read}
      onFolder={(folder) => {
        askFolder(pull.id, folder);
        read();
      }}
    />
  );
}
