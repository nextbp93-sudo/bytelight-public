import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from './workshopWalk';
import { stride } from './meadow';

test('Workshop uses meadow speed outside and allows simultaneous independent movement', () => {
  const s = controls();
  s.v = 1;
  const start = s.step(0);
  s.world.goal = 'pond';
  s.world.revision++;
  const next = s.step(1 / 60);
  assert.ok(Math.abs(next.z - start.z - stride(0, 1, 0, 1 / 60)[1]) < 1e-6);
  assert.notDeepEqual([next.ox, next.oz], [start.ox, start.oz]);
  s.stop();
  const stopped = s.step(1 / 60);
  assert.deepEqual([stopped.ox, stopped.oz], [next.ox, next.oz]);
});
test('Turning then stepping moves Ash, not Jaclyn or her camera', () => {
  const s = controls();
  s.world.turn = 1;
  s.world.revision++;
  const a = s.step(0.016);
  assert.equal(a.heading, 0);
  s.world.point = s.world.ahead!();
  s.world.goal = 'go';
  s.world.revision++;
  for (let i = 0; i < 40; i++) s.step(0.016);
  const b = s.step(0.016);
  assert.ok(b.oz - a.oz > 1.5);
  assert.deepEqual([a.x, a.z, a.yaw], [b.x, b.z, b.yaw]);
});
test('Eye request requires matching frame and rejects on stop', async () => {
  const s = controls();
  const frame = s.world.look!();
  s.receive(s.request - 1, 'AAAA');
  s.receive(s.request, '/9j/AA==');
  assert.equal((await frame).type, 'image/jpeg');
  const pending = s.world.look!();
  s.stop();
  await assert.rejects(pending);
});
test('Workshop can ascend and descend the cottage stairs', () => {
  const s = controls();
  s.v = -1;
  for (let i = 0; i < 360; i++) s.step(1 / 60);
  const top = s.step(0);
  assert.equal(top.y, 3);
  assert.ok(top.z >= -3.56);
  s.v = 1;
  for (let i = 0; i < 360; i++) s.step(1 / 60);
  assert.ok(s.step(0).z > 6);
});

test('Paired poses expire, handholding walks, hunts block gestures', () => {
  const s = controls();
  for (const kind of ['hug', 'kiss'] as const) {
    assert.equal(s.world.gesture?.(kind), true);
    assert.equal(s.step(0.01).pose, kind);
    for (let i = 0; i < 180; i++) s.step(1 / 60);
    assert.equal(s.step(0).pose, '');
  }
  assert.ok(s.world.gesture?.('hand'));
  s.v = 1;
  const a = s.step(0),
    b = s.step(0.03);
  assert.ok(b.oz > a.oz && b.z > a.z);
  s.world.seeking = true;
  assert.equal(s.world.gesture?.('kiss'), false);
});
test('Stars collect once, survive reload; Ash can hide out of reach', () => {
  const s = controls();
  s.world.goal = 'star';
  s.world.revision++;
  for (let i = 0; i < 220; i++) s.step(1 / 60);
  assert.equal(s.collected(), 1);
  const restored = controls();
  restored.restore(s.save());
  assert.equal(restored.collected(), 1);
  restored.resetStars();
  assert.equal(restored.collected(), 0);
  restored.setTrees(JSON.stringify([{ x: 16, z: -18, r: 0.65 }]));
  const spot = restored.world.cover!()[0];
  assert.ok(spot);
  restored.world.conceal!(spot);
  assert.equal(restored.world.tag!(), false);
  assert.equal(restored.world.gesture!('hug'), false);
  assert.ok(restored.world.hint!(2));
});
