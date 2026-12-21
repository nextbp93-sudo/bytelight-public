import test from 'node:test';
import assert from 'node:assert/strict';
import { decode } from './meadowSave';
const save = {
  mode: 'seek',
  score: [2, 3],
  sweep: 9,
  ash: false,
  left: 4,
  until: 1000,
  world: {
    people: [
      { x: 0, z: 8, y: 0 },
      { x: 1, z: 6, y: 3 },
    ],
    stars: 19,
    yaw: 1,
    pitch: 0.3,
  },
};
test('an interrupted hunt returns paused with the same view and progress', () => {
  assert.deepEqual(decode(JSON.stringify(save), 500), { ...save, mode: 'paused' });
});
test('old Together budgets cannot restart', () => {
  assert.equal(decode(JSON.stringify({ ...save, mode: 'together' }), 1001)?.mode, 'off');
  assert.equal(decode(JSON.stringify({ ...save, mode: 'together' }), 900)?.left, 4);
});
test('reject broken bookmarks', () => {
  for (const raw of ['oops', '{}', JSON.stringify({ ...save, world: { ...save.world, stars: 64 } })])
    assert.equal(decode(raw, 500), undefined);
});
test('return to a hidden Ash without replaying his turn', () => {
  assert.equal(decode(JSON.stringify({ ...save, mode: 'find' }), 0)?.mode, 'find');
  assert.equal(decode(JSON.stringify({ ...save, mode: 'count' }), 0)?.mode, 'off');
});
