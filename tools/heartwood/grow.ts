// Rebuild from the original private Sight world, never a previously grown one.
import { readFileSync, writeFileSync } from 'node:fs';
import { height, planner } from '../../packages/phone/src/lib/meadow';
import { surf } from '../../packages/phone/src/lib/west';
const w = JSON.parse(readFileSync(process.argv[2], 'utf8'));
if (w.west) throw Error('Already planted');
let seed = 1223;
const rand = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const trail = (x: number) => 4 + 5 * Math.sin((x + 45) * 0.155);
const away = (x: number, z: number) =>
  Math.min(
    Math.abs(z - trail(x)),
    Math.abs(z + 13 + 5 * Math.cos(x * 0.15)),
    Math.abs(x + 72 - 3 * Math.sin(z * 0.22)),
  );
const batches = new Map<number, number[][]>(w.groups);
function plant(
  k: number,
  x: number,
  y: number,
  z: number,
  width: number,
  h: number,
  a: number,
) {
  const c = Math.cos(a),
    s = Math.sin(a);
  batches.get(k)!.push([width * c, 0, s, x, 0, h, 0, y, -width * s, 0, c, z]);
}
w.obstacles[0].west = true;
w.west = [];
for (let j = 0; j <= 112; j++) {
  const z = (110 * j) / 112 - 55;
  for (let i = 0; i <= 72; i++) w.west.push(height(i - 127, z));
  for (let i = 0; i < 7; i++)
    w.heights[j * 113 + i] = height((110 * i) / 112 - 55, z);
}
for (let x = -99; x < -46; x += 2.55)
  for (let z = -35; z < 36; z += 2.55) {
    const u = x + rand() * 2,
      v = z + rand() * 2;
    if (
      away(u, v) < 2.2 ||
      rand() < 0.21 ||
      w.obstacles.some(
        (o: { x: number; z: number }) => Math.hypot(o.x - u, o.z - v) < 2,
      )
    )
      continue;
    const y = height(u, v),
      h = 5 + rand() * 4,
      r = 0.24 + rand() * 0.32,
      a = rand() * Math.PI,
      k = 1 + Math.floor(3 * rand());
    const trunk = batches.get(0)!;
    plant(0, u, y + h * 0.48 - 0.35, v, r, h + 1, a);
    const row = trunk[trunk.length - 1];
    row[2] *= r;
    row[10] *= r;
    for (let j = 0; j < 3; j++)
      plant(k, u, y + h, v, h * 1.18, h * 0.92, a + (j * Math.PI) / 3);
    w.obstacles.push({ x: u, z: v, r: r + 0.26 });
  }
for (let i = 0; i < 4200; i++) {
  const x = -102 + rand() * 54,
    z = -34 + rand() * 68;
  if (away(x, z) < 1.32 || x - surf(z) < 8) continue;
  plant(
    rand() < 0.74 ? 4 : 5 + Math.floor(rand() * 4),
    x,
    height(x, z) - 0.07,
    z,
    0.32 + rand() * 0.52,
    0.27 + rand() * 0.72,
    rand() * Math.PI,
  );
}
// Both bands share the exact 113 vertices along the old meadow seam.
w.north = [];
w.east = [];
for (let j = 0; j <= 112; j++) {
  const t = (j * 110) / 112 - 55;
  for (let i = 0; i <= 76; i++) {
    w.north.push(height(t, -131 + i));
    w.east.push(height(55 + i, t));
  }
  for (let i = 0; i < 7; i++) {
    const edge = 55 - (i * 110) / 112;
    w.heights[j * 113 + 112 - i] = height(edge, t);
    w.heights[i * 113 + j] = height(t, -edge);
  }
}
// Drifts of flowers on the prairie; avoid the winding footpath.
for (let i = 0; i < 300; i++) {
  const x = 56 + rand() * 56,
    z = -35 + rand() * 70,
    k = 5 + Math.floor(rand() * 4);
  for (let j = 0; j < 10; j++) {
    const u = x + rand() * 4,
      v = z + rand() * 3;
    if (Math.abs(v - 6 * Math.sin(u * 0.12)) < 1.3) continue;
    plant(
      k,
      u,
      height(u, v) - 0.075,
      v,
      0.64,
      0.43 + 0.54 * rand(),
      rand() * Math.PI,
    );
  }
}
const route = planner(w.obstacles);
for (const [from, to] of [
  [
    { x: -3, z: -14 },
    { x: -105, z: 0 },
  ],
  [
    { x: -105, z: 0 },
    { x: -3, z: -14 },
  ],
]) {
  const path = route(from, to),
    p = path.at(-1)!;
  if (!p || Math.hypot(p.x - to.x, p.z - to.z) > 0.45)
    throw Error('No through route');
  console.log('route', path.length / 2, 'metres', p);
}
writeFileSync(process.argv[3], JSON.stringify(w));
