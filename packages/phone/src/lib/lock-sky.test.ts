import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { LockSky } from '../components/LockSky';

test('the lock screen draws distinct sky signs, including night and snow showers', () => {
  const drawings = new Set<string>();
  for (const [code, day, title] of [
    [0,true,'Sun'], [0,false,'Moon'], [2,true,'Partly sunny'], [2,false,'Partly cloudy night'],
    [3,true,'Cloudy'], [45,true,'Fog'], [61,false,'Rain'], [85,false,'Snow'], [95,true,'Thunderstorm'],
  ] as const) {
    const svg = renderToStaticMarkup(createElement(LockSky, { code, day }));
    assert.ok(svg.includes('aria-label="' + title + '"'));
    drawings.add(svg.replace(/aria-label="[^"]+"/g, ''));
  }
  assert.equal(drawings.size, 9);
});
