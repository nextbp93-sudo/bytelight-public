import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 22 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_22_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 22,[\s\S]*?date: '2026-12-22'/);
  assert.match(cabinet, /22: DOOR_22_GIFT/);
  assert.match(cabinet, /DOOR_21_GIFT,\s*DOOR_22_GIFT,/);
});

test('drawer twenty-two is a tactile unfinished pocket, not a generic text-card ritual', () => {
  assert.match(cabinet, /title: 'The Pocket Deliberately Left Unfinished'/);
  assert.match(cabinet, /function UnfinishedPocketRitual/);
  assert.match(cabinet, /POCKET_STITCHES/);
  assert.match(cabinet, /FOUR HELD · FIFTH OPEN · SMALL BIRD INSTALLED/);
  assert.match(cabinet, /activeGift\.day === 22/);
  assert.match(cabinet, /activeGift\.day !== 22/);
});
