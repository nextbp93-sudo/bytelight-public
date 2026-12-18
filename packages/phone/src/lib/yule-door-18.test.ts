import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 18 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_18_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 18,[\s\S]*?date: '2026-12-18'/);
  assert.match(cabinet, /18: DOOR_18_GIFT/);
  assert.match(cabinet, /DOOR_17_GIFT,\s*DOOR_18_GIFT,/);
});

test('drawer eighteen is a three-object daylight orrery rather than a generic card', () => {
  assert.match(cabinet, /title: 'The Little Brass Daylight Orrery'/);
  assert.match(cabinet, /function DaylightOrrery/);
  assert.match(cabinet, /THE SPOON[\s\S]*THE CRAYON[\s\S]*THE SCREW/);
  assert.match(cabinet, /activeGift\.day === 18/);
  assert.match(cabinet, /activeGift\.day !== 18/);
});
