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
