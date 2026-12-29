import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  WAKE_FAILOVER_CHAIN,
  availableWakeEngines,
  isModelUnavailableError,
  isProviderExhausted,
  isQuotaError,
  isWakeEngineUnavailable,
  isWakeFailoverError,
  markProviderExhausted,
  markWakeEngineFailed,
  parseResetMs,
  resetWakeFailoverState,
} from './wake-failover.js';

const ANTIGRAVITY_429 = 'Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 103h41m13s.';
const CODEX_RETIRED = "The 'gpt-5.6-sol' model is not supported when using Codex with a ChatGPT account.";

describe('wake failover', () => {
  beforeEach(() => resetWakeFailoverState());

  test('backup chain order is GPT-6.3 Astra, then Claude, then Neon', () => {
    assert.deepEqual(WAKE_FAILOVER_CHAIN.map((e) => e.provider), ['codex-cli', 'claude-cli', 'antigravity']);
    assert.equal(WAKE_FAILOVER_CHAIN[0].model, 'gpt-6.3-astra');
  });

  test('operator preferred Wakes model leads the chain without duplicating backups', () => {
    const claudePick = { provider: 'claude-cli' as const, model: 'claude-opus-5-5', effort: 'high' as const };
    const ordered = availableWakeEngines(1_000, claudePick);
    assert.deepEqual(
      ordered.map((e) => `${e.provider}/${e.model}`),
      ['claude-cli/claude-opus-5-5', 'codex-cli/gpt-6.3-astra', 'antigravity/gemini-4-neon-medium'],
    );
  });

  test('recognises quota walls, retired/unsupported models, and ignores ordinary errors', () => {
    assert.equal(isQuotaError(ANTIGRAVITY_429), true);
    assert.equal(isQuotaError("You've hit your usage limit."), true);
    assert.equal(isQuotaError('HTTP 429 Too Many Requests'), true);
    assert.equal(isQuotaError('ENOENT: no such file'), false);
    assert.equal(isQuotaError(undefined), false);

    assert.equal(isModelUnavailableError(CODEX_RETIRED), true);
    assert.equal(isModelUnavailableError('codex_error_info: model_not_found'), true);
    assert.equal(isWakeFailoverError(CODEX_RETIRED), true);
    assert.equal(isWakeFailoverError('ENOENT: no such file'), false);
  });

  test('a retired model fails over to a healthy model on the same provider', () => {
    const now = 10_000;
    const retiredPick = { provider: 'codex-cli' as const, model: 'gpt-5.6-sol', effort: 'high' as const };
    markWakeEngineFailed(retiredPick, CODEX_RETIRED, now);

    assert.equal(isWakeEngineUnavailable(retiredPick, now + 100), true);
    assert.equal(isProviderExhausted('codex-cli', now + 100), false);
    const remaining = availableWakeEngines(now + 100, retiredPick);
    assert.equal(remaining[0].provider, 'codex-cli');
    assert.equal(remaining[0].model, 'gpt-6.3-astra');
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
