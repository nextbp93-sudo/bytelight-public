import test from 'node:test';
import assert from 'node:assert/strict';
import { joinWorkshopPack } from './workshopPack';

test('Silk pack joins exact byte views in order, rejecting missing thirds', () => {
  const first = Uint8Array.of(7, 1, 0, 8).subarray(1, 3);
  const last = Uint8Array.of(255, 4, 5);
  assert.deepEqual(joinWorkshopPack([first, Uint8Array.of(3), last]), Uint8Array.of(1, 0, 3, 255, 4, 5));
  assert.throws(() => joinWorkshopPack([first, last]));
  assert.throws(() => joinWorkshopPack([first, new Uint8Array(), last]));
});
