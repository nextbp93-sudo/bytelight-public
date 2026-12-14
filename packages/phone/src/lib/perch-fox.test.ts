import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PerchFox, foxPose } from '../components/PerchFox';

test('fox naps in Rooms, perks up for typing and reacts before settling', () => {
  assert.equal(foxPose('rooms', false, null), 'sleep');
  assert.equal(foxPose('chat', false, null), 'watch');
  assert.equal(foxPose('chat', true, null), 'perk');
  assert.equal(foxPose('chat', true, 'send'), 'send');
  assert.equal(foxPose('rooms', false, 'pet'), 'pet');
});
test('both perches render a named non-submit button with a pixel fox', () => {
  for (const place of ['rooms','chat'] as const) {
    const html = renderToStaticMarkup(createElement(PerchFox, { place }));
    assert.match(html, /type="button"/);
    assert.match(html, /aria-label="Pet the fox"/);
    assert.match(html, /crispEdges/);
    assert.match(html, /fox-tail/);
  }
});
