export type Point = { x: number; z: number };
export type Obstacle = Point & { r: number };
export const pond = { x: 4, z: -5 };
export const shore = (x: number, z: number) => Math.hypot((x - pond.x) / 6, (z - pond.z) / 4.7);
export const radius = 42;
export const canSeek = (action: string) =>
  ['look', 'left', 'right', 'step', 'stay', 'speak'].includes(action);
export const cottageDistance = (x: number, z: number) => Math.max(Math.abs(x + 3) - 5, Math.abs(z + 21) - 4);
export function height(x: number, z: number) {
  const d = shore(x, z);
  const hills =
    1.25 +
    0.55 * Math.sin(0.29 * x + 0.08 * z) +
    0.46 * Math.cos(0.33 * z) +
    0.24 * Math.sin(0.48 * x - 0.18 * z);
  const blend = Math.min(1, Math.max(0, (cottageDistance(x, z) - 1) / 3));
  if (blend < 1) return 1.5 + (hills - 1.5) * blend;
  return d < 1 ? (d - 1) * 1.6 : Math.min(1, (d - 1) * 0.9) * hills;
}
export function blocked(x: number, z: number, objects: Obstacle[]) {
  const u = Math.abs(x + 3),
    v = z + 21;
  if (u < 5.45 && Math.abs(v) < 4.45 && (u > 4.55 || v < -3.55 || (v > 3.55 && u > 0.95))) return true;
  if ((u < 1.45 && v < -2.45 && v > -4) || (x < -5.8 && x > -8 && Math.abs(v) < 1.85)) return true;
  return (
    Math.hypot(x, z) > radius || shore(x, z) < 1.09 || objects.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)
  );
}
export function stride(x: number, z: number, yaw: number, elapsed: number) {
  const s = (Math.min(0.05, elapsed) * 5.9) / Math.max(1, Math.hypot(x, z));
  return [(x * Math.cos(yaw) + z * Math.sin(yaw)) * s, (z * Math.cos(yaw) - x * Math.sin(yaw)) * s];
}
export function walk(p: Point, dx: number, dz: number, objects: Obstacle[]) {
  if (!blocked(p.x + dx, p.z, objects)) p.x += dx;
  if (!blocked(p.x, p.z + dz, objects)) p.z += dz;
}

// Test a whole crown against the sight line, including the camera end.
export function occludes(player: Point, eye: Point, tree: Obstacle) {
  const dx = eye.x - player.x,
    dz = eye.z - player.z;
  const t = ((tree.x - player.x) * dx + (tree.z - player.z) * dz) / Math.max(0.0001, dx * dx + dz * dz);
  if (t < 0) return false;
  const k = Math.min(1, t);
  return Math.hypot(player.x + k * dx - tree.x, player.z + k * dz - tree.z) < tree.r + 0.34;
}
export type Goal = 'meet' | 'pond' | 'star' | 'stay' | 'go';
export type Touch = 'hug' | 'kiss' | 'hand';
export type WalkSession = {
  original?: boolean;
  storybook?: boolean;
  cover?: () => ReturnType<typeof hidingSpots>;
  conceal?: (p: Point) => void;
  tag?: () => boolean;
  hint?: (level: number) => string;
  holding?: boolean;
  approach?: Touch;
  arrived?: (kind: Touch | null) => void;
  goal: Goal;
  snapshot: string;
  guide?: (s: string) => void;
  seeking?: boolean;
  sawFrame?: boolean;
  gesture?: (kind: Touch, mutual?: boolean) => boolean;
  ahead?: () => Point;
  events?: string[];
  look?: () => Promise<Blob>;
  turn?: number;
  revision: number;
  point?: Point;
  notice?: (event: string) => void;
};
export function decision(row: { role: string; content: string; deleted_at?: string | null }, id: string) {
  if (row.role !== 'companion' || row.deleted_at) return null;
  const match =
    /\[walk:([a-z0-9-]+):(meet|pond|star|stay|left|right|go:(-?\d{1,2}),\s*(-?\d{1,2}))\]\s*$/i.exec(
      row.content,
    );
  if (!match || match[1] !== id) return null;
  const point = match[3] !== undefined ? { x: Number(match[3]), z: Number(match[4]) } : undefined;
  if (point && blocked(point.x, point.z, [])) return null;
  const words = row.content.slice(0, match.index).trim();
  const tag = /\[touch:(hug|kiss|hand|release)\]$/i.exec(words);
  return {
    touch: tag?.[1].toLowerCase() as Touch | 'release' | undefined,
    point,
    turn: match[2].toLowerCase() === 'left' ? 1 : match[2].toLowerCase() === 'right' ? -1 : 0,
    goal: /^(left|right)$/i.test(match[2])
      ? ('stay' as const)
      : point
        ? ('go' as const)
        : (match[2].toLowerCase() as Goal),
    words: tag ? words.slice(0, tag.index).trim() : words,
  };
}

// A half-unit grid with four-way movement. Build the static map once per visit.
export function planner(objects: Obstacle[]) {
  const side = radius * 4 + 1,
    size = side * side;
  const point = (i: number) => ({ x: (i % side) * 0.5 - radius, z: Math.floor(i / side) * 0.5 - radius });
  const index = (p: Point) => Math.round((p.z + radius) * 2) * side + Math.round((p.x + radius) * 2);
  const open = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const p = point(i);
    open[i] = Number(!blocked(p.x, p.z, objects));
  }
  return (from: Point, to: Point) => {
    const start = index(from),
      prev = new Int32Array(size).fill(-1),
      queue = [start];
    prev[start] = start;
    let best = start,
      dist = Infinity;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k],
        p = point(i),
        d = Math.hypot(p.x - to.x, p.z - to.z);
      if (d < dist) {
        best = i;
        dist = d;
      }
      if (d < 0.45) break;
      for (const j of [i - 1, i + 1, i + side, i - side]) {
        if (!open[j] || prev[j] !== -1 || Math.abs((j % side) - (i % side)) > 1) continue;
        prev[j] = i;
        queue.push(j);
      }
    }
    const path: Point[] = [];
    for (let i = best; i !== start; i = prev[i]) path.push(point(i));
    return path.reverse();
  };
}

// Patrol only public terrain, never the hider’s position.
const patrol = [
  { x: -3, z: -20 },
  { x: 13, z: -6 },
  { x: 19, z: 18 },
  { x: -18, z: 14 },
  { x: -23, z: -12 },
  { x: 9, z: -26 },
  { x: 30, z: -12 },
  { x: 29, z: 9 },
  { x: 0, z: 33 },
  { x: -28, z: 19 },
  { x: -34, z: -6 },
  { x: -14, z: -31 },
];
export function nextSweep(turn: number, words: string) {
  if (/\[spotted\]/i.test(words)) return;
  return patrol[(turn - 1) % patrol.length];
}

export function canTag(a: Point, b: Point, trees: Obstacle[]) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > 2.4) return false;
  for (let i = 1; i < 24; i++) {
    if (blocked(a.x + ((b.x - a.x) * i) / 24, a.z + ((b.z - a.z) * i) / 24, trees)) return false;
  }
  return true;
}

export function hidingSpots(from: Point, trees: Obstacle[], route: ReturnType<typeof planner>) {
  const spots: (Point & { label: string })[] = [];
  function add(x: number, z: number, label: string) {
    if (
      Math.hypot(x, z) > 38 ||
      Math.hypot(x - from.x, z - from.z) < 11 ||
      blocked(x, z, trees) ||
      spots.some((p) => Math.hypot(p.x - x, p.z - z) < 7)
    )
      return;
    const end = route(from, { x, z }).at(-1);
    if (end && Math.hypot(end.x - x, end.z - z) < 0.49) spots.push({ x, z, label });
  }
  const shuffled = trees.map((tree) => ({ tree, key: Math.random() })).sort((a, b) => a.key - b.key);
  for (const { tree: t } of shuffled) {
    const d = Math.hypot(t.x - from.x, t.z - from.z);
    if (d < 10) continue;
    const f = (t.r + 0.65) / d;
    const x = Math.round(t.x + (t.x - from.x) * f),
      z = Math.round(t.z + (t.z - from.z) * f);
    add(
      x,
      z,
      (z < -14 ? 'northern' : z > 14 ? 'southern' : 'central') + (x < 0 ? ' west' : ' east') + ' pines',
    );
    if (spots.length === 4) break;
  }
  if (spots.length < 4 || Math.random() < 0.35) add(-5, -22, 'inside the cottage');
  return spots.slice(-4);
}
