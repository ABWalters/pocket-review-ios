// Decides whether a production EAS Update may go out. An update only reaches a build with the same
// native code, so it is published only when this commit's native fingerprint equals the fingerprint
// of the newest finished production iOS build (the one in TestFlight).
//
// Usage (CI): node scripts/production-update-gate.mjs <fingerprint.json> <builds.json>
// The decision is pure (see decideProductionUpdate); the CLI only reads files and writes outputs.

import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function decideProductionUpdate({ fingerprint, builds }) {
  const current = fingerprint?.hash || null;
  const latest = (Array.isArray(builds) ? builds : [])
    .filter((build) => build?.status === 'FINISHED' && build?.platform === 'IOS')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  const built = latest?.fingerprint?.hash || null;
  const base = { currentFingerprint: current, buildId: latest?.id ?? null, buildFingerprint: built };

  if (!current) return { ...base, publish: false, reason: 'the current fingerprint is unknown' };
  if (!latest) return { ...base, publish: false, reason: 'no finished production iOS build found' };
  if (!built) return { ...base, publish: false, reason: 'the latest build has no fingerprint' };
  if (built !== current) {
    return { ...base, publish: false, reason: 'the native code differs from the latest build' };
  }
  return { ...base, publish: true, reason: 'the native fingerprint matches the latest build' };
}

const TESTFLIGHT_HINT =
  'A new TestFlight build is needed. Run `npx testflight --profile production`, then the next ' +
  'merge to main publishes the update.';

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function report(decision) {
  const outcome = decision.publish
    ? `**Published** to the \`production\` channel (${decision.reason}).`
    : `**Not published**: ${decision.reason}. ${TESTFLIGHT_HINT}`;
  const lines = [
    '## Production update',
    '',
    `- Native fingerprint of this commit: \`${decision.currentFingerprint ?? 'unknown'}\``,
    `- Latest finished production iOS build: \`${decision.buildId ?? 'none'}\``,
    `- Its fingerprint: \`${decision.buildFingerprint ?? 'unknown'}\``,
    '',
    outcome,
    '',
  ];
  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join('\n')}\n`);
  }
  if (!decision.publish) {
    console.log(`::warning title=Production update skipped::${decision.reason}. ${TESTFLIGHT_HINT}`);
  }
  const output = `publish=${decision.publish}\n`;
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, output);
  } else {
    process.stdout.write(output);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [fingerprintPath, buildsPath] = process.argv.slice(2);
  report(
    decideProductionUpdate({
      fingerprint: readJson(fingerprintPath),
      builds: readJson(buildsPath),
    }),
  );
}
