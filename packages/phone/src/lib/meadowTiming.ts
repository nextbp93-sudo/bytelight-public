import type { AnimationClip } from 'three';

export function alignWalkCycle(clip: AnimationClip) {
  const start = Math.min(...clip.tracks.map((track) => track.times[0]));
  // GLTFLoader shares time arrays across bones. Shifting each track would
  // subtract the lead-in repeatedly and cut the first step out of the loop.
  const timelines = new Set(clip.tracks.map((track) => track.times));
  for (const times of timelines) {
    for (let i = 0; i < times.length; i++) times[i] -= start;
  }
  clip.resetDuration();
}
