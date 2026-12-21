import test from 'node:test';
import assert from 'node:assert/strict';
import { cottageView } from './cottageView';

test('passing the old threshold never toggles a whole storey', () => {
  const sample = (z: number) => cottageView({ x: -3, y: 1.92, z }, { x: -3, y: 4, z: z + 5 });
  let prev = sample(-18);
  for (let i = 1; i <= 3000; i++) {
    const v = sample(-18 + i / 1000);
    assert(Math.abs(v.ceiling - prev.ceiling) < 0.01);
    assert(Math.abs(v.behind - prev.behind) < 0.012);
    prev = v;
  }
  assert(sample(-18).ceiling < 4.74);
  assert(sample(-15).ceiling > 10);
});
test('camera behind a wing clears the intervening wall even with both ends outside', () => {
  const p = { x: 4, y: 1.5, z: -16.8 };
  assert(cottageView(p, { ...p, z: -25 }).behind < 1);
  assert(cottageView(p, { ...p, z: -12 }).behind > 6);
});
test('distant views from low ground keep the chimney above the roof', () => {
  const p = { x: 0, y: 0, z: 0 };
  assert(cottageView(p, { ...p, z: 6 }).ceiling > 11);
});
