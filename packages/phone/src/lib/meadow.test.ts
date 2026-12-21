import test from 'node:test';
import assert from 'node:assert/strict';
import { walk, height, blocked, pond, stride } from './meadow';
test('land, shore, and world edge', () => {
  assert.equal(blocked(0, 8, []), false);
  assert.equal(blocked(pond.x, pond.z, []), true);
  assert(height(pond.x, pond.z) < 0);
  assert(blocked(43, 0, []));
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

import { Together } from './together';
test('one invitation, bounded reactions, no polling turns for idle play', () => {
  const walk = new Together();
  walk.notice('found');
  assert.equal(walk.next(0), null);
  walk.start(0);
  assert.match(walk.next(0)!, /began/);
  assert.equal(walk.next(30000), null);
  for (let i = 1; i <= 5; i++) {
    walk.notice('arrival');
    walk.notice('arrival');
    walk.notice('found');
    assert.equal(walk.next(i * 30000 - 1), null);
    assert.equal(walk.next(i * 30000), 'arrival; found');
  }
  walk.notice('found');
  assert.equal(walk.next(180000), null);
  assert.equal(walk.left, 0);
  walk.start(0);
  walk.next(0);
  walk.notice('found');
  assert.equal(walk.next(600001), null);
  walk.start(0);
  walk.stop();
  assert.equal(walk.next(1), null);
});
test('coordinate choices limited to the meadow', () => {
  const row = (s: string) => ({ role: 'companion', content: 'Over here! [walk:abc:' + s + ']' });
  assert.deepEqual(decision(row('go:-10,12'), 'abc')?.point, { x: -10, z: 12 });
  assert.equal(decision(row('go:35,35'), 'abc'), null);
  assert.equal(decision(row('go:4,-5'), 'abc'), null);
});
test('look turns stop walking and rotate in opposite directions', () => {
  const turn = (s: string) => decision({ role: 'companion', content: '[walk:abc:' + s + ']' }, 'abc');
  assert.equal(turn('LEFT')?.turn, 1);
  assert.equal(turn('right')?.turn, -1);
  assert.equal(turn('left')?.goal, 'stay');
  assert.equal(turn('spin'), null);
});

import { canSeek } from './meadow';
test('seeker can look and walk but never follow, listen for hints, or use landmarks', () => {
  for (const a of ['meet', 'listen', 'pond', 'star', 'go', 'unknown']) assert.equal(canSeek(a), false);
  for (const a of ['left', 'right', 'look', 'step', 'stay', 'speak']) assert(canSeek(a));
});
test('cottage door is walkable and the new outer hills are reachable', () => {
  assert(!blocked(-3, -17, []));
  assert(blocked(-5, -17, []));
  assert(!blocked(36, 0, []));
  assert.equal(planner([])({ x: -3, z: 7 }, { x: -3, z: -21 }).at(-1)?.z, -21);
});

import { nextSweep } from './meadow';
test('search keeps moving beyond three passes and never expires on a miss', () => {
  assert.deepEqual(nextSweep(1, 'Still searching'), { x: -3, z: -20 });
  assert.deepEqual(nextSweep(2, 'No luck'), { x: 13, z: -6 });
  for (let turn = 3; turn <= 10000; turn++) {
    const point = nextSweep(turn, 'No luck');
    assert(point);
    assert(!blocked(point.x, point.z, []));
    assert.notDeepEqual(point, nextSweep(turn - 1, ''));
  }
});
test('a sighting keeps the seeker in the area for the approach', () => {
  assert.equal(nextSweep(3, 'Behind that pine [spotted]'), undefined);
});
test('only live companion walk replies can offer gestures or release hands', () => {
  const parse = (s: string, role = 'companion') => decision({ role, content: s + ' [walk:abc:stay]' }, 'abc');
  for (const action of ['hug', 'kiss', 'hand', 'release']) {
    const r = parse('Hey ♡ [touch:' + action + ']');
    assert.equal(r?.touch, action);
    assert.equal(r?.words, 'Hey ♡');
  }
  assert.equal(parse('[touch:kiss]', 'user'), null);
  assert(!parse('[touch:kiss] just quoting')?.touch);
  assert(!parse('[touch:other]')?.touch);
});
import { hidingSpots, canTag } from './meadow';
test('Ash can only hide in distinct reachable cover away from the seeker', () => {
  const trees = [
    { x: 18, z: 6, r: 0.8 },
    { x: -17, z: 6, r: 0.8 },
    { x: 3, z: 32, r: 0.8 },
    { x: 0, z: 10, r: 0.8 },
  ];
  const from = { x: 0, z: 8 };
  const spots = hidingSpots(from, trees, planner(trees));
  assert.equal(spots.length, 4);
  for (const p of spots) {
    assert(!blocked(p.x, p.z, trees));
    assert(Math.hypot(p.x, p.z - 8) > 10);
    assert(!canTag(from, p, trees));
    assert(canTag(p, { x: p.x + 0.1, z: p.z }, []));
  }
  assert(!canTag({ x: -3, z: -25.6 }, { x: -3, z: -24 }, []));
  assert(!canTag({ x: 17, z: 6 }, { x: 19, z: 6 }, trees));
});
