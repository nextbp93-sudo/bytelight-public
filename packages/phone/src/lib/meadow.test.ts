import test from 'node:test';
import assert from 'node:assert/strict';
import { walk, height, blocked, pond, stride } from './meadow';
test('land, shore, and world edge', () => {
  assert.equal(blocked(0, 8, []), false);
  assert.equal(blocked(pond.x, pond.z, []), true);
  assert(height(pond.x, pond.z) < 0);
  assert(blocked(31, 0, []));
});
test('camera relative, diagonal speed capped, long frames cannot tunnel', () => {
  const [x, z] = stride(1, -1, 0, 1);
  assert(x > 0 && z < 0 && Math.hypot(x, z) <= 0.31);
  assert(stride(0, -1, Math.PI / 2, 0.03)[0] < 0);
  const p = { x: 0, z: 8 };
  walk(p, 0, -0.3, [{ x: 0, z: 7.2, r: 0.65 }]);
  assert.equal(p.z, 8);
  walk(p, 0.2, 0, []);
  assert.equal(p.x, 0.2);
});
