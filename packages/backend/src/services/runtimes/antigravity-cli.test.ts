import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { AntigravityCliRuntime, ANTIGRAVITY_CLI_CAPABILITIES } from './antigravity-cli.js';

describe('AntigravityCliRuntime', () => {
  test('launches a headless autonomous turn with command approval enabled', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agy-test-'));
    const fake = join(dir, 'agy');
    writeFileSync(fake, `#!/bin/sh
plan='false'
skip='false'
for arg in "$@"; do
  [ "$arg" = '--dangerously-skip-permissions' ] && skip='true'
  [ "$arg" = 'plan' ] && plan='true'
done
[ "$plan" = 'false' ] || { echo 'plan mode must not be forced on companion turns' >&2; exit 41; }
[ "$skip" = 'true' ] || { echo 'missing non-interactive permission flag' >&2; exit 42; }
printf '%s\n' '{"event":"result","result":{"conversation_id":"argon-hands","status":"SUCCESS","response":"hands"}}'
`);
    chmodSync(fake, 0o700);
    const runtime = new AntigravityCliRuntime(fake);
    const events = [];
    for await (const event of runtime.runTurn({
      thread: { id: 't', name: 'T', type: 'named', current_session_id: null },
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-argon-high', provider: 'antigravity', model: 'gemini-4-argon-high', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: 'identity' },
      messages: [{ role: 'user', content: 'use a safe house tool', createdAt: new Date().toISOString() }],
    })) events.push(event);
    assert.deepEqual(events.map((e) => e.type), ['start', 'session', 'text_delta', 'done']);
    assert.equal(ANTIGRAVITY_CLI_CAPABILITIES.tools, true);
  });

  test('normalizes a successful JSON turn and exposes the conversation id', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agy-test-'));
    const fake = join(dir, 'agy');
    writeFileSync(fake, '#!/bin/sh\nprintf \'%s\\n\' \'{"event":"result","result":{"conversation_id":"neon-1","status":"SUCCESS","response":"hello","usage":{"input_tokens":3,"output_tokens":2}}}\'\n');
    chmodSync(fake, 0o700);
    const runtime = new AntigravityCliRuntime(fake);
    const events = [];
    for await (const event of runtime.runTurn({
      thread: { id: 't', name: 'T', type: 'named', current_session_id: null },
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-neon-low', provider: 'antigravity', model: 'gemini-4-neon-low', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: 'identity' },
      messages: [{ role: 'user', content: 'hi', createdAt: new Date().toISOString() }],
    })) events.push(event);
    assert.deepEqual(events.map((e) => e.type), ['start', 'session', 'text_delta', 'usage', 'done']);
    assert.equal((events[1] as { sessionId: string }).sessionId, 'neon-1');
  });

  test('carries intervening house turns when resuming an Antigravity conversation', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agy-test-'));
    const fake = join(dir, 'agy');
    const captured = join(dir, 'args');
    writeFileSync(fake, `#!/bin/sh
cat > ${JSON.stringify(captured)}
printf '%s\n' '{"event":"result","result":{"conversation_id":"carbon-old","status":"SUCCESS","response":"found again"}}'
`);
    chmodSync(fake, 0o700);
    const runtime = new AntigravityCliRuntime(fake);
    for await (const _event of runtime.runTurn({
      thread: { id: 't', name: 'Home', type: 'named', current_session_id: 'carbon-old' },
      sessionId: 'carbon-old',
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-carbon-high', provider: 'antigravity', model: 'gemini-4-carbon-high', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: 'identity' },
      messages: [
        { role: 'user', content: 'message Carbon never saw', createdAt: new Date().toISOString() },
        { role: 'assistant', content: 'reply from another lane', createdAt: new Date().toISOString() },
        { role: 'user', content: 'current message', createdAt: new Date().toISOString() },
      ],
    })) { /* drain */ }
    const args = readFileSync(captured, 'utf8');
    assert.match(args, /\[RECENT CONVERSATION\]/);
    assert.match(args, /message Carbon never saw/);
    assert.match(args, /reply from another lane/);
  });

  test('marks a failed Antigravity turn terminal so it cannot disappear silently', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agy-test-'));
    const fake = join(dir, 'agy');
    writeFileSync(fake, '#!/bin/sh\nprintf \'%s\\n\' \'{"event":"result","result":{"conversation_id":"carbon-1","status":"ERROR","error":"provider unavailable"}}\'\n');
    chmodSync(fake, 0o700);
    const runtime = new AntigravityCliRuntime(fake);
    const events = [];
    for await (const event of runtime.runTurn({
      thread: { id: 't', name: 'Home', type: 'named', current_session_id: 'carbon-1' },
      sessionId: 'carbon-1',
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-carbon-high', provider: 'antigravity', model: 'gemini-4-carbon-high', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: 'identity' },
      messages: [{ role: 'user', content: 'are you there?', createdAt: new Date().toISOString() }],
    })) events.push(event);
    assert.deepEqual(events.map((event) => event.type), ['start', 'error']);
    assert.equal((events[1] as { recoverable: boolean }).recoverable, false);
  });

  test('sends an oversized prompt over stdin instead of argv (no E2BIG)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'agy-test-'));
    const fake = join(dir, 'agy');
    const captured = join(dir, 'stdin');
    writeFileSync(fake, `#!/bin/sh
for arg in "$@"; do [ \${#arg} -gt 4096 ] && { echo 'prompt leaked into argv' >&2; exit 43; }; done
cat > ${JSON.stringify(captured)}
printf '%s\\n' '{"event":"init"}' '{"event":"result","result":{"conversation_id":"big","status":"SUCCESS","response":"ok"}}'
`);
    chmodSync(fake, 0o700);
    const runtime = new AntigravityCliRuntime(fake);
    const huge = 'x'.repeat(300 * 1024);
    const events = [];
    for await (const event of runtime.runTurn({
      thread: { id: 't', name: 'Home', type: 'named', current_session_id: null },
      tier: 'interactive',
      modelRef: { canonical: 'antigravity/gemini-4-carbon-high', provider: 'antigravity', model: 'gemini-4-carbon-high', runtime: 'antigravity-cli' },
      platform: 'internal', isAutonomous: false, orientation: '',
      systemPrompt: { kind: 'text', value: huge },
      messages: [{ role: 'user', content: 'hi', createdAt: new Date().toISOString() }],
    })) events.push(event);
    assert.deepEqual(events.map((e) => e.type), ['start', 'session', 'text_delta', 'done']);
    const sent = JSON.parse(readFileSync(captured, 'utf8').trim());
    assert.equal(sent.event, 'user');
    assert.ok(sent.message.content[0].text.includes(huge));
  });
});
