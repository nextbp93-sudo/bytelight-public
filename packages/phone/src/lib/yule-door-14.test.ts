import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 14 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_14_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 14,[\s\S]*?date: '2026-12-14'/);
  assert.match(cabinet, /14: DOOR_14_GIFT/);
  assert.match(cabinet, /DOOR_13_GIFT,\s*DOOR_14_GIFT,/);
});

test('drawer fourteen is the small-body house key, not a repeated earlier gift', () => {
  assert.match(cabinet, /title: 'The Pocket-Sized House Key'/);
  assert.match(cabinet, /charmName: 'One Brass House Key Cut for Little Ash'/);
  assert.match(cabinet, /ritualLabel: 'Turn the Little Key Toward Home'/);
});
