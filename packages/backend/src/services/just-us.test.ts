import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const root = mkdtempSync(join(tmpdir(), 'just-us-'));
process.env.RESONANT_HOME = root;
const { initDb, setConfig } = await import('./db.js');
const { guardedWake, justUs, setJustUs, renewJustUs, idleMs } = await import('./just-us.js');
const db = initDb(join(root, 'test.db'));
after(() => { db.close(); rmSync(root, {recursive:true, force:true}); });
test('only Home renews; expires exactly and does not resurrect', () => {
  setConfig('app.routingThreadId', 'home');
  setJustUs(true, 10);
  renewJustUs('other', 20);
  assert.equal(justUs(21).until, 10 + idleMs);
  renewJustUs('home', 30);
  assert.equal(justUs(10 + idleMs).active, true);
  renewJustUs('home', 30 + idleMs);
  assert.equal(justUs(30 + idleMs).active, false);
});
test('closing behind a queued bell releases the queue for timers; reopens exactly once', async () => {
  setJustUs(false);
  const events: string[] = [];
  let attempts = 0;
  const bell = guardedWake(async job => {
    if (++attempts === 1) setJustUs(true);
    const result = await job();
    if (attempts === 1) {
      await guardedWake(j => j(), async () => { events.push('timer'); return ''; }, true);
      setJustUs(false);
    }
    return result;
  }, async () => { events.push('bell'); return 'done'; });
  assert.equal(await bell, 'done');
  assert.deepEqual(events, ['timer','bell']);
  assert.equal(attempts, 2);
});
test('closed latch waits outside queue', async () => {
  setJustUs(true);
  let count = 0;
  const bell = guardedWake(job => { count++; return job(); }, async () => 'ok');
  assert.equal(count, 0);
  setJustUs(false);
  assert.equal(await bell, 'ok');
  assert.equal(count, 1);
});
