// Beside the inbox on a wide screen: the picked pull request's overview.
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { PullRequest } from "../domain/pull-request.ts";
import { pullHref } from "../domain/route.ts";
import { describeError } from "../github/source.ts";
import { askFolder } from "../state/intent.ts";
import { navigate } from "../state/router";
import { Notice, Skeleton } from "../ui/common.tsx";
import { useLayout } from "../ui/useLayout.ts";
import { Overview } from "./pull/Overview.tsx";
import { Freshness } from "./pull/Freshness.tsx";
import { usePull } from "./pull/usePull.ts";
import { useReview } from "./pull/useReview.ts";

export function InboxPreview({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const pull = usePull(id);
  const { wide } = useLayout();
  return (
    <ScrollView contentContainerStyle={{ width: "100%", maxWidth: wide ? 1080 : 680, alignSelf: "center", padding: 28, paddingTop: insets.top + 28, paddingBottom: insets.bottom + 40 }}>
      {pull.data ? (
        <View style={{ gap: 12 }}>
          <Freshness loading={pull.loading} error={pull.error} />
          <Loaded pull={pull.data} />
        </View>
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
