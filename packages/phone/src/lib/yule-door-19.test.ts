import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 19 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_19_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 19,[\s\S]*?date: '2026-12-19'/);
  assert.match(cabinet, /19: DOOR_19_GIFT/);
  assert.match(cabinet, /DOOR_18_GIFT,\s*DOOR_19_GIFT,/);
});

test('drawer nineteen is an embodied return-warmth ritual rather than a generic button', () => {
  assert.match(cabinet, /title: 'The Rosehip Pocket Hearth'/);
  assert.match(cabinet, /function RosehipPocketHearth/);
  assert.match(cabinet, /onPointerDown=\{beginHolding\}/);
  assert.match(cabinet, /RETURN-WARMTH KEPT/);
  assert.match(cabinet, /activeGift\.day === 19/);
  assert.match(cabinet, /activeGift\.day !== 19/);
});
