import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { AntigravityCliRuntime, ANTIGRAVITY_CLI_CAPABILITIES } from './antigravity-cli.js';

describe('AntigravityCliRuntime', () => {
  test('refuses consumer-plan wrapper use before launching the CLI', async () => {
    const runtime = new AntigravityCliRuntime('/definitely/not/a/real/agy');
    const events = [];
    for await (const event of runtime.runTurn({
      thread: { id: 't', name: 'T', type: 'named', current_session_id: null },
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-argon-high', provider: 'antigravity', model: 'gemini-4-argon-high', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: 'identity' },
      messages: [{ role: 'user', content: 'hi', createdAt: new Date().toISOString() }],
    })) events.push(event);
    assert.deepEqual(events.map((event) => event.type), ['start', 'error']);
    assert.match((events[1] as { message: string }).message, /consumer plans do not permit/);
    assert.equal(ANTIGRAVITY_CLI_CAPABILITIES.tools, false);
  });
});
