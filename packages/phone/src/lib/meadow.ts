import { onMap, woods, highland, prairie } from './west';
import { footprint, roomBlocked, upper, stairs, elevation } from './cottage';
export type Point = { x: number; z: number };
export type Obstacle = Point & { r: number; west?: boolean; downstairs?: boolean };
export const pond = { x: 4, z: -5 };
export const shore = (x: number, z: number) => Math.hypot((x - pond.x) / 6, (z - pond.z) / 4.7);
export const radius = 42;
export const canSeek = (action: string) =>
  ['look', 'left', 'right', 'step', 'stay', 'speak'].includes(action);
export const cottageDistance = (x: number, z: number) => footprint(x, z);
export function height(x: number, z: number) {
  const d = shore(x, z);
  const hills =
    1.25 +
    0.55 * Math.sin(0.29 * x + 0.08 * z) +
    0.46 * Math.cos(0.33 * z) +
    0.24 * Math.sin(0.48 * x - 0.18 * z);
  if (z < -49 && x>=-55 && x<=55) return highland(x,z,hills);
  if (x>49) return prairie(x,z,hills);
  if (x < -49) return hills + (woods(x,z,hills)-hills)*Math.min(1,(-49-x)/6);
  const blend = Math.min(1, Math.max(0, (cottageDistance(x, z) - 1) / 3));
  if (blend < 1) return 1.5 + (hills - 1.5) * blend;
  return d < 1 ? (d - 1) * 1.6 : Math.min(1, (d - 1) * 0.9) * hills;
}
export function blocked(x: number, z: number, objects: Obstacle[]) {
  if (roomBlocked(x, z)) return true;
  return (
    (objects[0]?.west ? !onMap(x,z) : Math.hypot(x,z)>radius) || shore(x, z) < 1.09 || objects.some((o) => Math.abs(x-o.x)<o.r && Math.hypot(x - o.x, z - o.z) < o.r)
  );
}
export function stride(x: number, z: number, yaw: number, elapsed: number) {
  const s = (Math.min(0.05, elapsed) * 5.9) / Math.max(1, Math.hypot(x, z));
  return [(x * Math.cos(yaw) + z * Math.sin(yaw)) * s, (z * Math.cos(yaw) - x * Math.sin(yaw)) * s];
}
export function levelAt(p: Point & { y?: number }, x: number, z: number) {
  // The shared centre strip is the only transition. At its foot step
  // onto the ground floor; at its head step onto the upstairs landing.
  if (stairs(x, z)) return z + 21 < 1.55;
  if (stairs(p.x, p.z)) return p.z + 21 < 0;
  return upper(p);
}
export function canMove(p: Point & { y?: number }, x: number, z: number, objects: Obstacle[]) {
  const high = levelAt(p, x, z);
  if (high ? roomBlocked(x, z, true) : blocked(x, z, objects)) return false;
  if (high && objects.some((o) => !o.downstairs && Math.hypot(o.x - x, o.z - z) < o.r)) return false;
  return true;
}
export function walk(p: Point & { y?: number }, dx: number, dz: number, objects: Obstacle[]) {
  function step(x: number, z: number) {
    if (!canMove(p, x, z, objects)) return;
    const high = levelAt(p, x, z);
    p.x = x;
    p.z = z;
    if (p.y !== undefined) p.y = elevation(x, z, high, height(x, z));
  }
  step(p.x + dx, p.z);
  step(p.x, p.z + dz);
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
  choose?: (action: string) => string;
  whereabouts?: () => {
    ash: string;
    jaclyn: string;
    near: boolean;
    visible: boolean;
    seated: boolean;
    settling: boolean;
    asleep: boolean;
  };
  singleFile?: () => void;
  doorstep?: () => void;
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
  lookJpeg?: () => Promise<string>;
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
  const left = objects[0]?.west ? 115 : radius,
    north = objects[0]?.west ? 111 : radius,
    right = objects[0]?.west ? 105 : radius,
    side = (left+right)*2+1,
    size = side * ((north+radius)*2+1);
  const point = (i: number) => ({
    x: (i % side) * 0.5 - left,
    z: Math.floor(i / side) * 0.5 - north,
  });
  const index = (p: Point) => Math.round((p.z + north) * 2) * side + Math.round((p.x + left) * 2);
  const open = new Uint8Array(size);
  // Leave clearance for the chord between adjacent half-metre grid points.
  const clearance = objects[0]?.west ? objects.map(o=> o.downstairs ? o : {...o,r:Math.hypot(o.r,.25)+.01}) : objects;
  // Check only obstacles intersecting this half-metre row.
  let row=clearance;
  for (let i = 0; i < size; i++) {
    const p = point(i);
    if (i%side===0) row=clearance.filter(o=>Math.abs(o.z-p.z)<o.r);
    open[i] = Number(!roomBlocked(p.x,p.z) &&
      (objects[0]?.west ? onMap(p.x,p.z) : Math.hypot(p.x,p.z)<=radius) &&
      shore(p.x,p.z)>=1.09 && !row.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.r));
  }
  const groundRoute = (from: Point, to: Point) => {
    if (from.x < -left || from.x > right || from.z < -north || from.z>radius) return [];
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
  // Smaller grid upstairs so the landing beside the rail is a real route.
  const upstairs = (a: Point, b: Point) => {
    const points: Point[] = [];
    const ids = new Map<string, number>();
    for (let i = -18; i <= 18; i++)
      for (let j = -14; j <= 14; j++) {
        const x = -3 + i / 4,
          z = -21 + j / 4;
        if (roomBlocked(x, z, true)) continue;
        ids.set(x + ',' + z, points.length);
        points.push({ x, z });
      }
    const nearest = (p: Point) =>
      points.reduce(
        (n, q, i) =>
          Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(points[n].x - p.x, points[n].z - p.z) ? i : n,
        0,
      );
    const start = nearest(a),
      end = nearest(b),
      queue = [start],
      prev = new Int32Array(points.length).fill(-1);
    prev[start] = start;
    for (let k = 0; k < queue.length && prev[end] < 0; k++) {
      const i = queue[k],
        p = points[i];
      for (const [dx, dz] of [
        [0.25, 0],
        [-0.25, 0],
        [0, 0.25],
        [0, -0.25],
      ]) {
        const j = ids.get(p.x + dx + ',' + (p.z + dz));
        if (j === undefined || prev[j] >= 0) continue;
        prev[j] = i;
        queue.push(j);
      }
    }
    const path: Point[] = [];
    if (prev[end] >= 0) for (let i = end; i !== start; i = prev[i]) path.push(points[i]);
    return path.reverse();
  };
  const foot = { x: -3, z: -19.5 };
  return (from: Point, to: Point) => {
    const a = upper(from),
      b = upper(to);
    if (a === b) return a ? upstairs(from, to) : groundRoute(from, to);
    return a
      ? [...upstairs(from, foot), foot, ...groundRoute(foot, to)]
      : [...groundRoute(from, foot), foot, ...upstairs(foot, to)];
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
  if (upper(a) !== upper(b)) return false;
  if (Math.hypot(a.x - b.x, a.z - b.z) > 2.4) return false;
  for (let i = 1; i < 24; i++) {
    if (!canMove(a, a.x + ((b.x - a.x) * i) / 24, a.z + ((b.z - a.z) * i) / 24, trees)) return false;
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
  const shuffled = trees.filter((o) => !o.downstairs).map((tree) => ({ tree, key: Math.random() })).sort((a, b) => a.key - b.key);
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
  if (spots.length < 4 || Math.random() < 0.35) add(-6, -23, 'inside the cottage');
  return spots.slice(-4);
}
