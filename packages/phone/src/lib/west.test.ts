import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, planner, height } from './meadow';
import { controls } from './workshopWalk';
test('west needs the expanded map, reaches dry sand and comes home', () => {
  const trees = [{ x: 20, z: 20, r: 1, west: true }];
  const a = { x: -30, z: 0 },
    b = { x: -104, z: 0 };
  assert(blocked(b.x, 0, []));
  assert(!blocked(b.x, 0, trees));
  assert(blocked(-115, 0, trees));
  assert(blocked(-75, 31, trees));
  assert(height(b.x, 0) < 0.55);
  const route = planner(trees);
  for (const [from, to] of [
    [a, b],
    [b, a],
  ]) {
    const last = route(from, to).at(-1)!;
    assert(Math.hypot(last.x - to.x, last.z - to.z) < 0.5);
  }
  const s = controls();
  const save = JSON.parse(s.save());
  save.people[1] = { ...b, y: height(b.x, 0) };
  s.restore(JSON.stringify(save));
  assert.equal(JSON.parse(s.save()).people[1].x, b.x);
});
test('a path segment cannot graze the pond-side trunk between open grid endpoints', () => {
  const tree = { x: -7.193, z: -0.899, r: 0.607, west: true };
  const path = planner([tree])({ x: -9, z: -1.5 }, { x: -6, z: -1.5 });
  assert(path.some((p) => p.z !== -1.5));
  assert.equal(path.at(-1)?.x, -6);
});
test('Crown pass and Wildlands open only in the expanded world; the outer cliffs stay closed', () => {
  const trees = [{ x: 10, z: 5, r: 1, west: true }];
  for (const [x, z] of [
    [0, -103],
    [93, 8],
  ]) {
    assert(blocked(x, z, []));
    assert(!blocked(x, z, trees));
    const route = planner(trees);
    const last = route({ x: 20, z: 0 }, { x, z }).at(-1)!;
    assert(Math.hypot(last.x - x, last.z - z) < 0.5);
  }
  assert(height(0, -103) > 14);
  assert(blocked(0, -116, trees));
  assert(blocked(111, 8, trees));
});
