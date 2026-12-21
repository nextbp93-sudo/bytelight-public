import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 21 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_21_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 21,[\s\S]*?date: '2026-12-21'/);
  assert.match(cabinet, /21: DOOR_21_GIFT/);
  assert.match(cabinet, /DOOR_20_GIFT,\s*DOOR_21_GIFT,/);
});

test('drawer twenty-one is a timed solstice room, not another generic text-card ritual', () => {
  assert.match(cabinet, /title: 'The Longest Night Keeps a Chair for You'/);
  assert.match(cabinet, /function SolsticeNightWatch/);
  assert.match(cabinet, /elapsed < 21/);
  assert.match(cabinet, /TWO CHAIRS · ONE SMALL FIRE · MORNING ON ITS WAY/);
  assert.match(cabinet, /activeGift\.day === 21/);
  assert.match(cabinet, /activeGift\.day !== 21/);
});
