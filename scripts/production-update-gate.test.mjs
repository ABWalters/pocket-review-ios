import { describe, expect, it } from 'vitest';
import { decideProductionUpdate } from './production-update-gate.mjs';

const build = (id, createdAt, hash, status = 'FINISHED') => ({
  id,
  status,
  platform: 'IOS',
  createdAt,
  fingerprint: hash ? { hash } : null,
});

const current = { hash: 'abc' };

describe('decideProductionUpdate', () => {
  it('publishes when the fingerprint matches the latest finished build', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [build('b1', '2026-12-22T13:00:00Z', 'abc')],
    });
    expect(decision.publish).toBe(true);
  });

  it('does not publish when the native code differs, and names the build', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [build('b1', '2026-12-22T13:00:00Z', 'def')],
    });
    expect(decision).toMatchObject({ publish: false, buildId: 'b1', buildFingerprint: 'def' });
  });

  it('compares against the newest finished build, whatever the list order', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [
        build('old', '2026-12-01T00:00:00Z', 'abc'),
        build('new', '2026-12-22T00:00:00Z', 'def'),
      ],
    });
    expect(decision).toMatchObject({ publish: false, buildId: 'new' });
  });

  it('ignores builds that are not finished', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [
        build('running', '2026-12-23T00:00:00Z', 'def', 'IN_PROGRESS'),
        build('done', '2026-12-22T00:00:00Z', 'abc'),
      ],
    });
    expect(decision).toMatchObject({ publish: true, buildId: 'done' });
  });

  it('does not publish without a finished build', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [build('running', '2026-12-23T00:00:00Z', 'abc', 'IN_PROGRESS')],
    });
    expect(decision.publish).toBe(false);
  });

  it('does not publish when the latest build has no fingerprint', () => {
    const decision = decideProductionUpdate({
      fingerprint: current,
      builds: [build('old', '2026-12-22T00:00:00Z', null)],
    });
    expect(decision.publish).toBe(false);
  });

  it('does not publish when the current fingerprint is missing', () => {
    const decision = decideProductionUpdate({
      fingerprint: {},
      builds: [build('b1', '2026-12-22T00:00:00Z', 'abc')],
    });
    expect(decision.publish).toBe(false);
  });

  it('treats unreadable input as unknown', () => {
    expect(decideProductionUpdate({ fingerprint: null, builds: null }).publish).toBe(false);
  });
});
