import test from 'node:test';
import assert from 'node:assert/strict';
import { joinWorkshopPack } from './workshopPack';

test('Heartwood pack joins exact byte views in order, rejecting missing quarters', () => {
  const first = Uint8Array.of(7, 1, 0, 8).subarray(1, 3);
  const last = Uint8Array.of(255, 4, 5);
  assert.deepEqual(joinWorkshopPack([first, Uint8Array.of(3), Uint8Array.of(2), last]), Uint8Array.of(1, 0, 3, 2, 255, 4, 5));
  assert.throws(() => joinWorkshopPack([first, Uint8Array.of(3), last]));
  assert.throws(() => joinWorkshopPack([first, Uint8Array.of(3), new Uint8Array(), last]));
});
