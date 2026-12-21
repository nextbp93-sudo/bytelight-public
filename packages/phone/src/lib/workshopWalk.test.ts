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
