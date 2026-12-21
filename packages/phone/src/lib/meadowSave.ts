export type SceneSave = {
  people: { x: number; z: number; y: number; upper?: boolean }[];
  stars: number;
  yaw: number;
  pitch: number;
};
export type Round = 'off' | 'hide' | 'seek' | 'paused' | 'count' | 'find';
export type Bookmark = {
  mode: Round | 'together';
  score: number[];
  sweep: number;
  ash: boolean;
  left: number;
  until: number;
  world: SceneSave;
};
const key = 'elsewhere.meadow.tab.v1';
const natural = (n: number) => Number.isSafeInteger(n) && n >= 0;
export function decode(raw: string, now: number): Bookmark | undefined {
  try {
    const b: Bookmark = JSON.parse(raw),
      w = b.world;
    if (
      !['off', 'hide', 'seek', 'paused', 'count', 'find', 'together'].includes(b.mode) ||
      typeof b.ash !== 'boolean' ||
      (b.ash && b.mode !== 'off') ||
      !Array.isArray(b.score) ||
      b.score.length !== 2 ||
      !b.score.every(natural) ||
      !natural(b.sweep) ||
      !natural(b.left) ||
      b.left > 6 ||
      !natural(b.until) ||
      !natural(w.stars) ||
      w.stars > 63 ||
      !Number.isFinite(w.yaw) ||
      !(w.pitch >= 0.08 && w.pitch <= 1.05 && Number.isFinite(w.pitch)) ||
      !Array.isArray(w.people) ||
      w.people.length !== 2 ||
      !w.people.every((p) => [p.x, p.z, p.y].every(Number.isFinite) && Math.hypot(p.x, p.z) <= 42)
    )
      return;
    if (b.mode === 'seek') b.mode = 'paused';
    if (b.mode === 'count') b.mode = 'off';
    if (b.mode === 'together' && (!b.left || b.until <= now)) b.mode = 'off';
    return b;
  } catch {
    return;
  }
}
export function loadBookmark() {
  try {
    return decode(sessionStorage.getItem(key) || '', Date.now());
  } catch {
    return;
  }
}
export function saveBookmark(b: Bookmark) {
  try {
    sessionStorage.setItem(key, JSON.stringify(b));
  } catch {
    /* Storage unavailable: retain the mounted scene. */
  }
}
