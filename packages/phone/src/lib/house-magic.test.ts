import test from 'node:test';
import assert from 'node:assert/strict';
import { lightPosition, destination } from './house-magic';

test('foil catches light across the tile without leaving it', () => {
  assert.deepEqual([-100,0,100].map(lightPosition), [0,50,100]);
});
test('Pip stays inside the wallpaper and above the dock', () => {
  assert.deepEqual(destination(390,650,-10,-10), {x:44,y:44});
  assert.deepEqual(destination(390,650,500,800), {x:346,y:580});
  assert.deepEqual(destination(390,650,100,210), {x:100,y:210});
});
