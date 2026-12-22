import test from 'node:test';
import assert from 'node:assert/strict';
import { planner, blocked } from './meadow';
import { roomBlocked, floorY, elevation } from './cottage';
test('yellow door, glass wing and forge have open approaches but solid walls', () => {
  for (const x of [-3.52, -2.48]) for (let z = -15; z >= -18; z -= 0.05) assert(!blocked(x, z, []));
  for (const x of [-8, 2, 5]) assert(!blocked(x, -21, []));
  assert(blocked(-12, -21, []));
  assert(blocked(9, -21, []));
});
test('stairs rise three metres with no side exits and the nursery stays closed', () => {
  assert(roomBlocked(-2.15, -21));
  assert(roomBlocked(-3.8, -21, true));
  assert(roomBlocked(-4.86, -22.92, true));
  assert.equal(elevation(-3, -21 - 2.51, true, 1.5).toFixed(2), (floorY + 2.99).toFixed(2));
});
import { walk } from './meadow';
test('walk the route to either floor and back, including the wings', () => {
  const plan = planner([]);
  for (const [u, v, high] of [
    [-3, 2, 1],
    [3, 2, 1],
    [3, -2, 1],
    [-7.51, 0, 0], // beyond the Bloom Room tea table
    [9, 0, 0],
    [-3, -2, 0], // hearth aisle (the old centre point is now the table)
  ]) {
    const p = { x: -3, z: -14.5, y: 1.5 };
    for (const dest of [
      { x: -3 + u, z: -21 + v, y: floorY + 3 * high },
      { x: -3, z: -14.5, y: 1.5 },
    ]) {
      const route = plan(p, dest);
      for (const q of route) {
        for (let i = 0; i < 8; i++) {
          const dx = q.x - p.x,
            dz = q.z - p.z;
          walk(
            p,
            Math.sign(dx) * Math.min(0.09, Math.abs(dx)),
            Math.sign(dz) * Math.min(0.09, Math.abs(dz)),
            [],
          );
        }
        assert(Math.hypot(q.x - p.x, q.z - p.z) < 0.01, JSON.stringify({ p, q, dest }));
      }
      assert(Math.hypot(dest.x - p.x, dest.z - p.z, dest.y - p.y) < 0.45, JSON.stringify({ p, dest }));
    }
  }
});
