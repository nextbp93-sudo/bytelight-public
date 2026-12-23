import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from './workshopWalk';
import { Together } from './together';

test('Workshop restores both positions and view but never an active visit', () => {
  const s = controls();
  s.v = 1;
  s.yaw = 0.3;
  s.pitch = 0.42;
  s.world.goal = 'pond';
  s.world.revision++;
  for (let i = 0; i < 20; i++) s.step(1 / 60);
  s.v = 0;
  const state = s.step(0);
  const b = controls();
  b.restore(s.save());
  assert.deepEqual(b.step(0), state);
  assert.equal(b.world.goal, 'stay');
  assert.equal(b.h, 0);
  assert.equal(b.v, 0);
  const before = b.save();
  b.restore('{"people":[{},{}]}');
  b.restore('bad');
  assert.equal(b.save(), before);
});
test('Workshop events come from actual travel, not camera movement or standing still', () => {
  const s = controls();
  const events: string[] = [];
  s.world.notice = (e) => events.push(e);
  for (let i = 0; i < 600; i++) {
    s.yaw += 0.1;
    s.step(1 / 60);
  }
  assert.equal(events.length, 0);
  s.yaw = 0;
  s.v = -1;
  for (let i = 0; i < 570; i++) s.step(1 / 60);
  assert.ok(events.some((e) => e.includes('Landing')));
});
test('Together coalesces events, respects cooldown, stop, limit and expiry', () => {
  const b = new Together();
  b.start(0);
  assert.ok(b.next(0));
  b.notice('flowers');
  b.notice('flowers');
  assert.equal(b.next(29999), null);
  assert.equal(b.next(30000), 'flowers');
  for (let i = 2; i < 6; i++) {
    b.notice('new');
    assert.ok(b.next(i * 30000));
  }
  b.notice('more');
  assert.equal(b.next(200000), null);
  b.start(0);
  assert.equal(b.next(600000), null);
  b.start(0);
  b.stop();
  assert.equal(b.next(1), null);
});
