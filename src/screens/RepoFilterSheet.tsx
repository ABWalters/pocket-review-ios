// The repository picker. An empty selection means all; changes apply on every tap.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Minus } from "lucide-react-native";
import type { RepoCount } from "../domain/pull-page.ts";
import { groupRepos, searchRepos, SEARCH_THRESHOLD } from "../domain/repo-filter.ts";
import { Button, CheckMark, Eyebrow, SearchField, type } from "../ui/common.tsx";
import { Sheet } from "../ui/Sheet.tsx";
import { c } from "../ui/theme.ts";

export function RepoFilterSheet({
  repos,
  selected,
  matching,
  total,
  onChange,
  onClose,
}: {
  repos: readonly RepoCount[];
  selected: readonly string[];
  matching: number;
  total: number;
  onChange: (next: string[]) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const groups = groupRepos(repos, selected);
  const found = searchRepos(repos, selected, query);
  const toggle = (repo: string) =>
    onChange(selected.includes(repo) ? selected.filter((item) => item !== repo) : [...selected, repo]);

  const row = ({ repo, count }: RepoCount) => (
    <Row key={repo} label={repo} count={count} on={selected.includes(repo)} onPress={() => toggle(repo)} />
  );
  return (
    <Sheet
      title="Repositories"
      onClose={onClose}
      footer={<Button label={`Show ${matching} pull requests`} kind="primary" onPress={onClose} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={type.meta}>{selected.length} selected</Text>
        <Button label="Clear" kind="plain" disabled={selected.length === 0} onPress={() => onChange([])} />
      </View>
      {repos.length > SEARCH_THRESHOLD && (
        <SearchField placeholder="Find a repo" value={query} onChangeText={setQuery} />
      )}
      <View>
        {query.trim() === "" ? (
          <>
            <Row label="All repositories" count={total} on={selected.length === 0} mixed={selected.length > 0} onPress={() => onChange([])} />
            {groups.selected.length > 0 && (
              <>
                <Eyebrow>Selected</Eyebrow>
                {groups.selected.map(row)}
                <Eyebrow>Others</Eyebrow>
              </>
            )}
            {groups.others.map(row)}
          </>
        ) : (
          <>
            {found.map(row)}
            <Text style={type.small}>
              {found.length} of {repos.length} repos match
            </Text>
          </>
        )}
      </View>
    </Sheet>
  );
}

function Row({
  label,
  count,
  on,
  mixed,
  onPress,
}: {
  label: string;
  count: number;
  on: boolean;
  mixed?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={mixed ? "mixed" : on}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 }}
    >
      {mixed ? <Minus size={16} color={c.fg} /> : <CheckMark on={on} />}
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      <Text style={[type.meta, { color: c.faint }]}>{count}</Text>
    </Pressable>
  );
}
