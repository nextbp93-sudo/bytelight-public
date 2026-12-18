import assert from 'node:assert/strict';
import test from 'node:test';
import { begin, phase, act, HOUR, outfit, growth } from './plant-law';

test('a single check-in ends a coup, even after a year; growth never decays', () => {
  const initial = act(begin(0), 'tap', 1000);
  assert.equal(phase(initial, 1000 + 6 * HOUR), 'peel');
  assert.equal(phase(initial, 1000 + 12 * HOUR), 'coup');
  const back = act(initial, 'tap', 8760 * HOUR);
  assert.equal(phase(back, 8760 * HOUR), 'calm');
  assert.equal(back.days, 2);
  assert.equal(back.book.filter((e) => e.kind === 'coup').length, 1);
});
test('four quick taps give temporary powers, not four days of growth', () => {
  let s = begin(0);
  for (let i = 1; i <= 4; i++) s = act(s, 'tap', 100 * i);
  assert.equal(phase(s, 400), 'boss');
  assert.equal(s.days, 1);
  assert.equal(phase(s, 61000), 'calm');
  for (let i = 1; i < 14; i++) s = act(s, 'tap', i * 24 * HOUR);
  assert.equal(outfit(s.days), 'crown');
});
test('manual rebellion and dismissal do not mutate the old ledger', () => {
  const s = begin(0),
    revolt = act(s, 'release', 100);
  assert.equal(phase(revolt, 101), 'coup');
  assert.equal(s.book.length, 1);
  assert.equal(phase(act(revolt, 'tap', 200), 201), 'calm');
});

test('Larry grows on distinct Chicago check-in days without losing progress', () => {
  let s = begin(0);
  const heights = new Set<number>();
  for (let day = 1; day <= 61; day++) {
    s = act(s, 'tap', day * 24 * HOUR);
    heights.add(growth(s.days).height);
    assert.equal(s.days, day);
    assert.equal(act(s, 'tap', s.last + 500).days, day);
  }
  assert.equal(heights.size, 7);
  assert.equal(growth(60).next, undefined);
  assert.equal(growth(6).next, 7);
  assert.equal(growth(61).height, growth(365).height);
  assert.equal(act(s, 'tap', 9000 * HOUR).days, 62);
});
