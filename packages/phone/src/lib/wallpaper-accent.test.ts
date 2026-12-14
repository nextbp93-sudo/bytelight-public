import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accentFromPixels, withLookAccent, CLASSIC_GOLD } from './wallpaper-accent';

const fill = (r: number, g: number, b: number, n = 64) => Array.from({ length: n }, () => [r, g, b, 255]).flat();

test('a pink-and-purple sky reads as a pink-family glow', () => {
  const accent = accentFromPixels([...fill(230, 120, 170, 60), ...fill(20, 20, 40, 40)])!;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(accent.slice(i, i + 2), 16));
  assert.ok(r > g && b > g, accent);
});

test('a grey picture gives no accent, so the house falls back to gold', () => {
  assert.equal(accentFromPixels(fill(128, 128, 128)), null);
  assert.equal(withLookAccent({ lookAccent: undefined, accentOverride: null, accentPalette: 'Plum' }, null).accentOverride, CLASSIC_GOLD);
});

test('her own color choice is never overwritten', () => {
  const mine = { lookAccent: 'mine' as const, accentOverride: '#123456', accentPalette: null };
  assert.equal(withLookAccent(mine, '#ff00ff').accentOverride, '#123456');
});
