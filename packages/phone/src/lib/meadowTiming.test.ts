import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { AnimationClip, NumberKeyframeTrack } from 'three';
import { alignWalkCycle } from './meadowTiming';

test('shared bone timelines lose the lead-in only once and retain both steps', () => {
  const tracks = ['left', 'right', 'head'].map(
    (name) => new NumberKeyframeTrack(name, [0.05, 0.65, 1.25], [0, 1, 0]),
  );
  tracks[1].times = tracks[0].times;
  const clip = new AnimationClip('walk', -1, tracks);
  alignWalkCycle(clip);
  for (const track of tracks) {
    assert.equal(track.times[0], 0);
    assert.ok(Math.abs(track.times[1] - 0.6) < 1e-6);
  }
  assert.ok(Math.abs(clip.duration - 1.2) < 1e-6);
});
