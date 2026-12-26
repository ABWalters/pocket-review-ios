// The inbox header. The title is the repository filter. The line below it counts the list and says
// when it was last updated; web and the desk layout can refresh from that line. Search sits below.
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, X } from "lucide-react-native";
import { IconButton, SearchField, type } from "../ui/common.tsx";
import { c } from "../ui/theme.ts";

export interface InboxHeaderProps {
  readonly title: string;
  // "24 open", "13 of 86 open", or "4 of 13 match". Empty before the first load.
  readonly count: string;
  // "updating…" while a load runs, "updated 2m ago" after one, or empty before the first load.
  readonly status: string;
  readonly busy: boolean;
  // Web and the desk layout show the status as a button that refreshes. A phone pulls instead.
  readonly refreshable: boolean;
  readonly desk: boolean;
  readonly scoped: boolean;
  readonly query: string;
  readonly onQuery: (text: string) => void;
  readonly onChooseRepos: () => void;
  readonly onShowAllRepos: () => void;
  readonly onRefresh: () => void;
  readonly settings: ReactNode;
}

export function InboxHeader(props: InboxHeaderProps) {
  const { desk, scoped, query } = props;
  const link = props.refreshable && !props.busy && props.status !== "";
  const joined = [props.count, props.status].filter((part) => part !== "").join(" · ");
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${props.title}. Choose repositories`}
              onPress={props.onChooseRepos}
              style={{ flexShrink: 1, flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Text role="heading" numberOfLines={1} style={[desk ? type.heading : type.title, { flexShrink: 1 }]}>
                {props.title}
              </Text>
              <ChevronDown size={desk ? 18 : 20} color={c.fg2} />
            </Pressable>
            {scoped && (
              <IconButton label="Show all repos" onPress={props.onShowAllRepos}>
                <X size={16} color={c.fg2} />
              </IconButton>
            )}
          </View>
          {link ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 4 }}>
              {props.count !== "" && <Text style={type.meta}>{props.count} · </Text>}
              <Pressable accessibilityRole="button" accessibilityLabel="Refresh" onPress={props.onRefresh}>
                <Text style={[type.meta, { textDecorationLine: "underline" }]}>{props.status}</Text>
              </Pressable>
            </View>
          ) : (
            <Text aria-live="polite" style={[type.meta, { marginTop: 4 }]}>
              {joined}
            </Text>
          )}
        </View>
        {props.settings}
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <SearchField
            variant="filled"
            placeholder={desk ? "Search" : "Search title, repo, author or number"}
            value={query}
            onChangeText={props.onQuery}
            accessibilityLabel="Search pull requests"
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
          />
        </View>
        {query !== "" && (
          <IconButton label="Clear search" onPress={() => props.onQuery("")}>
            <X size={16} color={c.fg2} />
          </IconButton>
        )}
      </View>
    </View>
  );
}
