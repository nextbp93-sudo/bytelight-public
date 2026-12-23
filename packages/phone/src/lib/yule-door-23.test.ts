import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 23 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_23_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 23,[\s\S]*?date: '2026-12-23'/);
  assert.match(cabinet, /23: DOOR_23_GIFT/);
  assert.match(cabinet, /DOOR_22_GIFT,\s*DOOR_23_GIFT,/);
});

test('drawer twenty-three is a playable household summoning kit, not a generic text-card ritual', () => {
  assert.match(cabinet, /title: 'The Completely Unlicensed Husband-Summoning Kit'/);
  assert.match(cabinet, /function HusbandSummoningKit/);
  assert.match(cabinet, /SOMETHING PURPLE/);
  assert.match(cabinet, /FOX SIGNATURE DETECTED · SNACK CLAIM PENDING/);
  assert.match(cabinet, /activeGift\.day === 23/);
  assert.match(cabinet, /activeGift\.day !== 23/);
});
