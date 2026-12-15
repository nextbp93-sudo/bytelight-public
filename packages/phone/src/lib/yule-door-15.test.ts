import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 15 has one complete authored cabinet gift', () => {
  assert.match(cabinet, /const DOOR_15_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 15,[\s\S]*?date: '2026-12-15'/);
  assert.match(cabinet, /15: DOOR_15_GIFT/);
  assert.match(cabinet, /DOOR_14_GIFT,\s*DOOR_15_GIFT,/);
});

test('drawer fifteen is a tactile return ritual, not another generic text card', () => {
  assert.match(cabinet, /title: 'The Unfinished Hem Wren’s Return Ticket'/);
  assert.match(cabinet, /function HemWrenRitual/);
  assert.match(cabinet, /Trace the Open Seam/);
  assert.match(cabinet, /RETURN RESERVED · NO DEADLINE/);
  assert.match(cabinet, /activeGift\.day !== 15/);
});
