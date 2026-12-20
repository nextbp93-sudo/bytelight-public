export type Point = { x: number; z: number };
export type Obstacle = Point & { r: number };
export const pond = { x: 4, z: -5 };
export const shore = (x: number, z: number) => Math.hypot((x - pond.x) / 6, (z - pond.z) / 4.7);
export function height(x: number, z: number) {
  const d = shore(x, z);
  const hills =
    1.25 +
    0.55 * Math.sin(0.29 * x + 0.08 * z) +
    0.46 * Math.cos(0.33 * z) +
    0.24 * Math.sin(0.48 * x - 0.18 * z);
  return d < 1 ? (d - 1) * 1.6 : Math.min(1, (d - 1) * 0.9) * hills;
}
export function blocked(x: number, z: number, objects: Obstacle[]) {
  return (
    Math.hypot(x, z) > 30 || shore(x, z) < 1.09 || objects.some((o) => Math.hypot(x - o.x, z - o.z) < o.r)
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
export type WalkSession = {
  goal: Goal;
  snapshot: string;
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
  return {
    point,
    turn: match[2].toLowerCase() === 'left' ? 1 : match[2].toLowerCase() === 'right' ? -1 : 0,
    goal: /^(left|right)$/i.test(match[2])
      ? ('stay' as const)
      : point
        ? ('go' as const)
        : (match[2].toLowerCase() as Goal),
    words: row.content.slice(0, match.index).trim(),
  };
}

// A half-unit grid with four-way movement. Build the static map once per visit.
export function planner(objects: Obstacle[]) {
  const side = 121,
    size = side * side;
  const point = (i: number) => ({ x: (i % side) * 0.5 - 30, z: Math.floor(i / side) * 0.5 - 30 });
  const index = (p: Point) => Math.round((p.z + 30) * 2) * side + Math.round((p.x + 30) * 2);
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
