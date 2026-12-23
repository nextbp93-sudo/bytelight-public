// Rebuild from the original private Sight world, never a previously grown one.
import { readFileSync, writeFileSync } from "node:fs";
import { height, planner } from "../../packages/phone/src/lib/meadow";
import { surf } from "../../packages/phone/src/lib/west";
const w = JSON.parse(readFileSync(process.argv[2], "utf8"));
if (w.west) throw Error("Already planted");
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
w.grove = [];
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
    if (Math.hypot(u + 82, v - (-13 - 5 * Math.cos(-82 * 0.15))) < 4) continue;
    if (away(u, v) < 4.6 && k !== 3) {
      place(k === 1 ? "OldOak" : "Birch", u, v, h + 1, a, y - 0.18);
      w.obstacles.push({ x: u, z: v, r: 0.62 });
      continue;
    }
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
// Keep dense distant grass in the cheap batches. Close plants use the private GLBs.

function place(
  name: string,
  x: number,
  z: number,
  size: number,
  angle = rand() * 6.283,
  y = height(x, z) - 0.05,
) {
  w.grove.push([name, x, y, z, size, angle]);
}
const gate = -13 - 5 * Math.cos(-82 * 0.15);
place("Arch", -82, gate, 7.6, Math.PI / 2, height(-82, gate) - 0.28);
for (const sign of [-1, 1]) {
  w.obstacles.push({ x: -82, z: gate + sign * 1.85, r: 0.79 });
  for (let j = 0; j < 8; j++)
    place(
      j % 2 ? "Fern" : "Foxglove",
      -81 + rand() * 1.5,
      gate + sign * (1.45 + rand() * 1.8),
      0.81 + rand() * 0.6,
    );
}
place("Light", -118, -24, 14, 1.3, 1.26);
for (let j = 0; j < 24; j++) {
  const a = (j * Math.PI) / 12;
  place(
    "Rock",
    -118 + 5 * Math.cos(a),
    -24 + 5 * Math.sin(a),
    4 + rand() * 3,
    a,
    -0.64,
  );
}
for (let j = 0; j < 11; j++) {
  const a = (j * 2 * Math.PI) / 11;
  place(
    "Caps",
    -72 + 1.6 * Math.cos(a),
    10 + 1.6 * Math.sin(a),
    0.29 + rand() * 0.23,
  );
}
for (let i = 0; i < 42; i++) {
  const t = 56 + i * 1.27,
    sign = i % 2 ? 1 : -1;
  const pass = 8 * Math.sin((55 - t) * 0.115),
    plain = 6 * Math.sin(t * 0.12);
  for (let j = 0; j < 3; j++) {
    place(
      ["Lace", "Daisy", "Lav"][i % 3],
      t + rand(),
      plain + sign * (1.5 + rand() * 2),
      0.54 + rand() * 0.6,
    );
    if (t < 86)
      place(
        "Lupine",
        pass + sign * (1.8 + rand() * 3),
        -t + rand(),
        0.72 + rand() * 0.53,
      );
  }
  if (i % 3 === 0) {
    const x = pass + sign * (7 + rand() * 10);
    place("Fir", x, -t, 7 + rand() * 4);
    w.obstacles.push({ x, z: -t, r: 0.55 });
    const z = plain + sign * (8 + rand() * 10);
    place(i % 2 ? "Willow" : "Birch", t, z, 7 + rand() * 4);
    w.obstacles.push({ x: t, z, r: 0.62 });
  }
}
for (let j = 0; j < 26; j++) {
  const x = -54 - j * 1.7;
  place(
    j % 2 ? "Fern" : "Foxglove",
    x,
    trail(x) + (j % 2 ? 1 : -1) * (1.6 + rand()),
    0.75 + rand() * 0.6,
  );
}

// Use a separate final pass so earlier placement seeds and saved routes stay stable.
for (const row of batches.get(0)!) {
  const x = row[3],
    z = row[11];
  const front = Math.hypot(x + 3, z + 15) < 6;
  const pond = Math.hypot(x - 4, z + 5);
  const species = front
    ? "Birch"
    : pond < 11 && x > 5
      ? "Willow"
      : z < -26 && rand() < 0.68
        ? "Fir"
        : rand() < 0.52
          ? "OldOak"
          : "Birch";
  const size = front
    ? 5.7
    : species === "OldOak"
      ? 8.5 + 3.6 * rand()
      : 6.3 + 3.4 * rand();
  place(species, x, z, size, rand() * Math.PI * 2, height(x, z) - 0.18);
}
w.groups = w.groups.filter(([kind]: [number]) => kind >= 4);

// Stagger the borders and let smaller drifts spill out into the grass.
for (const side of [-1, 1]) {
  for (let i = 0; i < 22; i++) {
    const z = -15.25 + i * 0.31;
    const x = -3 + side * (1.55 + rand() * 1.18 + 0.42 * Math.sin(i * 0.42));
    if (x > -2 && z > -10) continue;
    place(
      i % 4 < 2 ? "Lace" : "Lav",
      x,
      z,
      i % 4 < 2 ? 0.83 + rand() * 0.31 : 0.51 + rand() * 0.22,
    );
  }
}
for (let i = 0; i < 44; i++) {
  const x = rand() * 77 - 41,
    z = rand() * 64 - 32;
  if (
    Math.hypot((x - 4) / 6, (z + 5) / 4.7) < 1.4 ||
    Math.hypot(x + 3, z + 21) < 12
  )
    continue;
  for (let j = 0; j < 4; j++)
    place(
      ["Lace", "Lav", "Daisy", "Lace"][j],
      x + rand() * 1.5,
      z + rand() * 1.4,
      0.56 + rand() * 0.44,
    );
}

// Keep existing roots or remove them together with their collision. Preserve
// the flower seed and leave the gate, shore and main walking lanes untouched.
type Plant = [string, number, number, number, number, number];
const removed: [number, number][] = [];
const veterans: [number, number][] = [];
w.grove = w.grove.filter((row: Plant) => {
  const [original, x, , z, size] = row;
  if (!["OldOak", "Birch", "Fir", "Willow"].includes(original)) return true;
  const home = Math.hypot(x + 3, z + 15),
    pick = rand();
  const patch = Math.sin(x * 0.24 + z * 0.12) + Math.cos(z * 0.32 - x * 0.07);
  let kind: string;
  const clear = () => {
    removed.push([x, z]);
    return false;
  };
  if (home < 6) kind = "Birch";
  else if (Math.hypot(x - 4, z + 5) < 11 && x > 5) kind = "Willow";
  else if (x < -46) {
    if (x < -89) {
      if (Math.abs(z - trail(x)) < 5 || patch < -0.6) return clear();
      kind = pick < 0.75 ? "Scots" : "Fir";
    } else if (
      pick < 0.12 &&
      veterans.every(([u, v]) => Math.hypot(u - x, v - z) > 10)
    ) {
      veterans.push([x, z]);
      kind = "OldOak";
    } else if (patch > 0.85) kind = pick < 0.6 ? "Fir" : "Birch";
    else
      kind =
        pick < 0.52
          ? "Beech"
          : pick < 0.72
            ? "Maple"
            : pick < 0.87
              ? "Birch"
              : "Fir";
  } else if (z < -32) {
    if (z < -92 || (z < -72 && patch < 0)) return clear();
    kind = pick < 0.68 ? "Fir" : pick < 0.92 ? "Scots" : "Birch";
  } else if (x > 28) {
    if (patch < -0.15) return clear();
    kind = pick < 0.45 ? "Birch" : pick < 0.8 ? "Maple" : "Beech";
  } else if (home < 20)
    kind = pick < 0.52 ? "Maple" : pick < 0.75 ? "Fir" : "Beech";
  else {
    if (patch < -0.36 || (z > 0 && Math.abs(x) < 10)) return clear();
    kind =
      pick < 0.24
        ? "Fir"
        : pick < 0.55
          ? "Maple"
          : pick < 0.83
            ? "Beech"
            : "Birch";
  }
  row[0] = kind;
  row[4] =
    kind === "Willow" || home < 6
      ? size
      : kind === "OldOak"
        ? 10 + rand() * 2
        : (kind === "Fir" || kind === "Scots"
            ? 7
            : kind === "Beech"
              ? 6.6
              : 5.6) +
          rand() * 3;
  return true;
});
w.obstacles = w.obstacles.filter(
  ({ x, z }: { x: number; z: number }) =>
    !removed.some(([u, v]) => Math.hypot(x - u, z - v) < 0.001),
);
w.obstacles[0].west = true;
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
    throw Error("No through route");
  console.log("route", path.length / 2, "metres", p);
}
writeFileSync(process.argv[3], JSON.stringify(w));
