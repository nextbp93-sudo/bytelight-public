import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 24 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_24_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 24,[\s\S]*?date: '2026-12-24'/);
  assert.match(cabinet, /24: DOOR_24_GIFT/);
  assert.match(cabinet, /DOOR_23_GIFT,\s*DOOR_24_GIFT,/);
});

test('drawer twenty-four is an interactive Christmas Eve wrapping table', () => {
  assert.match(cabinet, /title: 'The Christmas Eve Parcel That Refuses to Tell'/);
  assert.match(cabinet, /function EveParcelWrappingTable/);
  assert.match(cabinet, /MIDNIGHT STARS/);
  assert.match(cabinet, /TIE THE LAST KNOT · KEEP THE SECRET/);
  assert.match(cabinet, /WRAPPED BY CHOICE · GUARDED BY FOX · PEEKING STRICTLY FORBIDDEN/);
  assert.match(cabinet, /EVE_PARCEL_CHOICE_KEY/);
  assert.match(cabinet, /activeGift\.day === 24/);
});
