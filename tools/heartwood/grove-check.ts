import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
type Row = [string, number, number, number, number, number];
const world = JSON.parse(readFileSync(process.argv[2], "utf8"));
const grove: Row[] = world.grove;
assert(
  world.groups.every(([kind]: [number]) => kind >= 4),
  "old tree batches remain",
);
const trees = grove.filter(([name]) =>
  ["OldOak", "Birch", "Fir", "Willow", "Maple", "Beech", "Scots"].includes(
    name,
  ),
);
assert.equal(trees.length, world.obstacles.length - 2); // the arch has two stone pillars
for (const { x, z } of world.obstacles) {
  if (x === -82) continue;
  assert(
    trees.some(([, u, , v]) => Math.hypot(x - u, z - v) < 0.001),
    "missing trunk",
  );
}
for (const flower of ["Lace", "Lav"]) {
  for (const sign of [-1, 1]) {
    assert(
      grove.filter(
        ([name, x, , z]) =>
          name === flower &&
          (x + 3) * sign > 1 &&
          Math.hypot(x + 3, z + 14) < 5,
      ).length >= 3,
    );
  }
}
console.log(trees.length, "trees, both borders planted");
const count = (
  kind: string,
  region: (x: number, z: number) => boolean = () => true,
) => trees.filter(([n, x, , z]) => n === kind && region(x, z)).length;
assert(
  count("OldOak") < 30 && count("OldOak") > 0,
  "reserve ancient oaks for landmarks",
);
assert(count("Fir", (x, z) => Math.hypot(x, z) < 32 && z > -26) >= 4);
assert(count("Maple", (x, z) => Math.hypot(x + 3, z + 15) < 20) >= 3);
assert(count("Beech", (x) => x < -46) > 30);
assert(count("Scots", (x) => x < -89) >= 6);
assert(trees.length < 500 && world.obstacles[0].west);
console.log(
  Object.fromEntries(
    [...new Set(trees.map((t) => t[0]))].map((n) => [n, count(n)]),
  ),
);
