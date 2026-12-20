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
import { occludes, planner, decision } from './meadow';
test('camera sees wide crowns and near-camera trunks, not trees behind the player', () => {
  const eye = { x: 0, z: 6 },
    p = { x: 0, z: 0 };
  assert(occludes(p, eye, { x: 1.7, z: 3, r: 2 }));
  assert(occludes(p, eye, { x: 0, z: 6.1, r: 0.4 }));
  assert(!occludes(p, eye, { x: 0, z: -4, r: 2 }));
  assert(!occludes(p, eye, { x: 4, z: 4, r: 2 }));
});
test('a companion can walk around the pond', () => {
  const trees = [{ x: 4, z: 2, r: 0.7 }];
  const steps = planner(trees)({ x: 4, z: 4 }, { x: 4, z: -14 });
  assert(steps.length > 12);
  for (const step of steps) assert(!blocked(step.x, step.z, trees));
  assert(Math.hypot(steps.at(-1)!.x - 4, steps.at(-1)!.z + 14) <= 1);
});
test('only the matching companion reply can move Ash', () => {
  const row = { role: 'companion', content: 'Yes! [walk:abc:meet]' };
  assert.equal(decision(row, 'abc')?.goal, 'meet');
  assert.equal(decision(row, 'def'), null);
  assert.equal(decision({ ...row, role: 'user' }, 'abc'), null);
  assert.equal(decision({ ...row, deleted_at: 'x' }, 'abc'), null);
});
