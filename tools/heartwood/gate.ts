import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { blocked } from '../../packages/phone/src/lib/meadow';

const world = JSON.parse(readFileSync(process.argv[2], 'utf8'));
assert.equal(new Set(world.grove.map(([name]: [string]) => name)).size, 14);
const [, x, , z] = world.grove.find(([name]: [string]) => name === 'Arch');
for (const side of [-1, 1]) {
  assert(blocked(x, z + side * 1.85, world.obstacles), 'Missing pillar');
  for (let i = -30; i <= 30; i++)
    assert(!blocked(x + i / 10, z + side * 0.4, world.obstacles), 'Blocked arch');
}
console.log('14 types; both walking lanes open and both pillars solid');
