// The pull request's front page: what it is, how it stands, how much to read, what was written.
import { Pressable, Text, View } from "react-native";
import { Bot, Check, Circle, Minus, X } from "lucide-react-native";
import { checkChip, checkTally, continueLabel, durationLabel, folderRows, readingMinutes, reviewChip } from "../../domain/overview.ts";
import type { CheckRun } from "../../domain/pull-request.ts";
import { timeAgo } from "../../domain/time.ts";
import { Button, Eyebrow, openUrl, type } from "../../ui/common.tsx";
import { Markdown } from "../../ui/Markdown.tsx";
import { c } from "../../ui/theme.ts";
import type { Review } from "./useReview.ts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const card = { borderWidth: 1, borderColor: c.line, borderRadius: 6 } as const;

function Chip({ label, strong }: { label: string; strong?: boolean }) {
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, borderColor: strong ? c.btn : c.line, backgroundColor: strong ? c.btn : c.bg }}>
      <Text style={[type.small, { color: strong ? c.btnText : c.fg2 }]}>{label}</Text>
    </View>
  );
}

function Section({ title, right, children }: { title: string; right?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Eyebrow>{title}</Eyebrow>
        {right && <Text style={type.meta}>{right}</Text>}
      </View>
      {children}
    </View>
  );
}

const MARK: Record<CheckRun["state"], typeof Check> = { pass: Check, fail: X, running: Circle, neutral: Minus };

export function Overview({
  review,
  onFolder,
  onRead,
  columns,
}: {
  review: Review;
  onFolder: (folder: string) => void;
  // Wide screens have a button in the page, and read the description before the file count.
  onRead?: () => void;
  columns?: 1 | 2;
}) {
  const { pull, files, viewedCount } = review;
  const tally = checkTally(pull.checks);
  const checks = pull.checksUnavailable ? { label: "Checks not visible", strong: false } : checkChip(tally);
  const minutes = readingMinutes(files);
  const add = files.reduce((sum, file) => sum + file.additions, 0);
  const del = files.reduce((sum, file) => sum + file.deletions, 0);
  const bot = pull.author.endsWith("[bot]");
  const head = (
      <View style={{ gap: 10 }}>
        <Eyebrow>
          {pull.repo} · #{pull.number}
        </Eyebrow>
        <Text role="heading" style={[type.title, { fontSize: 28, lineHeight: 32 }]}>{pull.title}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.track, alignItems: "center", justifyContent: "center" }}>
            {bot ? <Bot size={14} color={c.fg2} /> : <Text style={type.meta}>{pull.author.slice(0, 1).toUpperCase()}</Text>}
          </View>
          <Text style={type.ui}>
            {pull.author} · opened {timeAgo(pull.createdAt)}
          </Text>
        </View>
        <Text style={[type.meta, { color: c.fg2 }]}>
          {pull.headRef} → {pull.baseRef}
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          <Chip label={pull.draft ? "Draft" : "Ready"} />
          <Chip label={checks.label} strong={checks.strong} />
          <Chip label={reviewChip(pull.reviewState)} />
        </View>
      </View>
  );
  const size = (
      <View style={[card, { padding: 14, gap: 10 }]}>
        <View style={{ flexDirection: "row", gap: 10, alignItems: "baseline" }}>
          <Text style={type.subhead}>{plural(files.length, "file")}</Text>
          <Text style={type.meta}>
            +{add} −{del}
          </Text>
          <Text style={[type.meta, { marginLeft: "auto" }]}>{minutes === 0 ? "nothing to read" : `${minutes} min read`}</Text>
        </View>
        <View role="progressbar" aria-label="Viewed files" aria-valuemin={0} aria-valuemax={files.length} aria-valuenow={viewedCount} style={{ height: 6, borderRadius: 3, backgroundColor: c.track }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.fg, width: `${files.length ? (viewedCount / files.length) * 100 : 0}%` }} />
        </View>
        <Text style={type.small}>
          {viewedCount}/{files.length} viewed
        </Text>
        {folderRows(files).map((row) => (
          <Pressable key={row.folder} accessibilityRole="button" onPress={() => onFolder(row.folder)} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8, borderTopWidth: 1, borderTopColor: c.line2 }}>
            <Text style={[type.meta, { color: c.fg, flex: 1 }]}>{row.label}</Text>
            <Text style={type.meta}>{row.viewed}/{row.files}</Text>
            <Text style={type.meta}>+{row.additions} −{row.deletions}</Text>
          </Pressable>
        ))}
      </View>
  );
  const description = (
      <Section title="Description">
        {pull.body?.trim() ? <Markdown text={pull.body} /> : <Text style={[type.body, { color: c.muted }]}>No description.</Text>}
      </Section>
  );
  const rest = (
    <>
      <Section title="Checks" right={pull.checksUnavailable ? undefined : tally.total === 0 ? "None ran" : `${tally.passing} of ${tally.total} passed`}>
        {pull.checksUnavailable ? (
          <Text style={[type.body, { color: c.muted }]}>
            This token cannot read checks. Add “Commit statuses: read”, or open the pull request on GitHub.
          </Text>
        ) : (
          pull.checks.map((check, index) => {
            const Mark = MARK[check.state];
            return (
              <View key={`${check.name}-${index}`} style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Mark size={14} color={check.state === "fail" ? c.fg : c.muted} strokeWidth={check.state === "fail" ? 3 : 2} />
                <Text style={[type.ui, { flex: 1 }]}>{check.name}</Text>
                <Text style={type.meta}>{check.state === "pass" || check.state === "neutral" ? durationLabel(check.seconds) : check.state}</Text>
                {check.url && <Button label="Log ↗" kind="plain" accessibilityLabel={`Log of ${check.name}`} onPress={() => openUrl(check.url ?? "")} />}
              </View>
            );
          })
        )}
      </Section>

      <Section title="Commits" right={String(pull.commits.length)}>
        {pull.commits.map((commit) => (
          <View key={commit.sha} style={{ flexDirection: "row", gap: 10, alignItems: "baseline" }}>
            <Text style={type.meta}>{commit.sha.slice(0, 7)}</Text>
            <Text style={[type.ui, { flex: 1 }]}>{commit.subject}</Text>
            {commit.sha === pull.headSha && <Text style={[type.meta, { color: c.fg }]}>head</Text>}
          </View>
        ))}
      </Section>

      {pull.labels.length > 0 && (
        <Section title="Labels">
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {pull.labels.map((label) => <Chip key={label} label={label} />)}
          </View>
        </Section>
      )}
      <Button label="Open on GitHub ↗" onPress={() => openUrl(pull.url)} />
    </>
  );
  const read = onRead && (
    <Button
      label={`${continueLabel(viewedCount)}${viewedCount ? ` ${viewedCount}/${files.length}` : ""}`}
      kind="primary"
      onPress={onRead}
      style={{ alignSelf: "flex-start", paddingHorizontal: 22, borderRadius: 24, minHeight: 48 }}
    />
  );
  if (columns === 2) {
    return (
      <View style={{ flexDirection: "row", gap: 40 }}>
        <View style={{ flex: 3, minWidth: 0, gap: 20 }}>{head}{read}{description}</View>
        <View style={{ flex: 2, minWidth: 0, gap: 20 }}>{size}{rest}</View>
      </View>
    );
  }
  return (
    <View style={{ gap: 20 }}>
      {head}
      {read}
      {columns ? description : size}
      {columns ? size : description}
      {rest}
    </View>
  );
}
