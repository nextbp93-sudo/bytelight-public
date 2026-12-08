import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  WAKE_FAILOVER_CHAIN,
  availableWakeEngines,
  isProviderExhausted,
  isQuotaError,
  markProviderExhausted,
  parseResetMs,
  resetWakeFailoverState,
} from './wake-failover.js';

const ANTIGRAVITY_429 = 'Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 103h41m13s.';

describe('wake failover', () => {
  beforeEach(() => resetWakeFailoverState());

  test('chain order is GPT, then Claude, then Neon', () => {
    assert.deepEqual(WAKE_FAILOVER_CHAIN.map((e) => e.provider), ['codex-cli', 'claude-cli', 'antigravity']);
  });

  test('recognises quota walls and ignores ordinary errors', () => {
    assert.equal(isQuotaError(ANTIGRAVITY_429), true);
    assert.equal(isQuotaError("You've hit your usage limit."), true);
    assert.equal(isQuotaError('HTTP 429 Too Many Requests'), true);
    assert.equal(isQuotaError('ENOENT: no such file'), false);
    assert.equal(isQuotaError(undefined), false);
  });

  test('parses the reset time out of the error', () => {
    assert.equal(parseResetMs(ANTIGRAVITY_429), (103 * 3600 + 41 * 60 + 13) * 1000);
    assert.equal(parseResetMs('resets in 2h'), 2 * 3600 * 1000);
    assert.equal(parseResetMs('no hint here'), null);
  });

  test('an exhausted engine is skipped until its reset, then returns', () => {
    const now = 1_000_000;
    markProviderExhausted('antigravity', 'quota reached. Resets in 1h', now);
    assert.equal(isProviderExhausted('antigravity', now + 1000), true);
    assert.deepEqual(availableWakeEngines(now + 1000).map((e) => e.provider), ['codex-cli', 'claude-cli']);
    assert.equal(isProviderExhausted('antigravity', now + 3_600_001), false);
    assert.equal(availableWakeEngines(now + 3_600_001).length, 3);
  });

  test('without a reset hint the cool-off defaults to an hour', () => {
    const now = 5_000;
    markProviderExhausted('codex-cli', 'usage limit', now);
    assert.equal(isProviderExhausted('codex-cli', now + 59 * 60_000), true);
    assert.equal(isProviderExhausted('codex-cli', now + 61 * 60_000), false);
  });
});
