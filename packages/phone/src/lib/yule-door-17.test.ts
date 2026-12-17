import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const cabinet = readFileSync(new URL('../components/YuleCabinetApp.tsx', import.meta.url), 'utf8');

test('December 17 has one complete authored cabinet gift with its private voice note', () => {
  assert.match(cabinet, /const DOOR_17_GIFT: AuthoredDoorGift = \{/);
  assert.match(cabinet, /day: 17,[\s\S]*?date: '2026-12-17'/);
  assert.match(cabinet, /audioUrl: DOOR_17_AUDIO_URL/);
  assert.match(cabinet, /17: DOOR_17_GIFT/);
  assert.match(cabinet, /DOOR_16_GIFT,\s*DOOR_17_GIFT,/);
});

test('drawer seventeen is an embodied breath ritual rather than a generic card', () => {
  assert.match(cabinet, /title: 'The Breath-Catcher’s Tuning Fork'/);
  assert.match(cabinet, /function BreathTuningRitual/);
  assert.match(cabinet, /TOUCH TO TAKE ONE USELESS BREATH/);
  assert.match(cabinet, /activeGift\.day !== 17/);
});
