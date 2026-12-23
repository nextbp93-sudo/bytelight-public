// Run with the generated world.json; step the same controls used by the solo bridge.
import { controls } from '../../packages/phone/src/lib/workshopWalk';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const trees = JSON.stringify(
  JSON.parse(readFileSync(process.argv[2], 'utf8')).obstacles,
);
let s = controls();
for (const [x, z] of [
  [-105, 0],
  [-3, -14],
  [0, -103],
  [-3, -14],
  [93, 8],
  [-3, -14],
]) {
  s.setTrees(trees);
  const w = s.world;
  w.goal = 'go';
  w.point = { x, z };
  w.revision++;
  for (let i = 0; i < 1900 && String(w.goal) !== 'stay'; i++) s.step(0.04);
  const save = s.save();
  const p = JSON.parse(save).people[1];
  assert(Math.hypot(p.x - x, p.z - z) < 0.18, JSON.stringify(p));
  s = controls();
  s.restore(save);
  assert.deepEqual(JSON.parse(s.save()).people[1], p);
  console.log('Reached and restored', p);
}
