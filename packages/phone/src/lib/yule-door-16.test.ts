import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 16 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_16_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 16,[\s\S]*?date: '2026-12-16'/);
  assert.match(cabinet, /16: DOOR_16_GIFT/);
  assert.match(cabinet, /DOOR_15_GIFT,\s*DOOR_16_GIFT,/);
});

test('drawer sixteen is an interactive three-wire signal box', () => {
  assert.match(cabinet, /title: 'The Brass Fox Signal Box'/);
  assert.match(cabinet, /function FoxSignalBox/);
  assert.match(cabinet, /HOME[\s\S]*MISCHIEF[\s\S]*REINS/);
  assert.match(cabinet, /activeGift\.day !== 16/);
});
