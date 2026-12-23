import test from 'node:test';
import assert from 'node:assert/strict';
import { joinWorkshopPack } from './workshopPack';

test('Kitchen pack joins exact byte views in order, rejecting missing halves', () => {
  const first = Uint8Array.of(7, 1, 0, 8).subarray(1, 3);
  const last = Uint8Array.of(255, 4, 5);
  assert.deepEqual(joinWorkshopPack([first, last]), Uint8Array.of(1, 0, 255, 4, 5));
  assert.throws(() => joinWorkshopPack([first]));
  assert.throws(() => joinWorkshopPack([first, new Uint8Array()]));
});
