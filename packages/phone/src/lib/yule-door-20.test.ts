import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 20 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_20_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 20,[\s\S]*?date: '2026-12-20'/);
  assert.match(cabinet, /20: DOOR_20_GIFT/);
  assert.match(cabinet, /DOOR_19_GIFT,\s*DOOR_20_GIFT,/);
});

test('drawer twenty is a two-reel impossible-pairing press rather than a generic card', () => {
  assert.match(cabinet, /title: 'The Impossible Pairing Press'/);
  assert.match(cabinet, /function ImpossiblePairingPress/);
  assert.match(cabinet, /SPIN BOTH BRASS REELS/);
  assert.match(cabinet, /KEEP THIS IMPOSSIBLE PAIRING/);
  assert.match(cabinet, /activeGift\.day === 20/);
  assert.match(cabinet, /activeGift\.day !== 20/);
});
