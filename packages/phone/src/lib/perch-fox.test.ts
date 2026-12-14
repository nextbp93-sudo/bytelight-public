import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PerchFox, foxPose } from '../components/PerchFox';
import { HomeScreen } from '../components/HomeScreen';
import { THEMES } from './theme';

test('fox naps in Rooms, perks up for typing and reacts before settling', () => {
  assert.equal(foxPose('rooms', false, null), 'sleep');
  assert.equal(foxPose('chat', false, null), 'watch');
  assert.equal(foxPose('chat', true, null), 'perk');
  assert.equal(foxPose('chat', true, 'send'), 'send');
  assert.equal(foxPose('rooms', false, 'pet'), 'pet');
});
test('all perches render a named non-submit button with a pixel fox', () => {
  for (const place of ['rooms','chat','home'] as const) {
    const html = renderToStaticMarkup(createElement(PerchFox, { place }));
    assert.match(html, /type="button"/);
    assert.match(html, /aria-label="Pet the fox"/);
    assert.match(html, /crispEdges/);
    assert.match(html, /viewBox="0 -10 40 36"/);
    assert.match(html, /height="72"/);
    assert.match(html, /fox-tail/);
  }
});


test('Home perches the fox outside the scrolling dock and respects the pet toggle', () => {
  const noop = () => {};
  const home = (showFox: boolean) => renderToStaticMarkup(createElement(HomeScreen, {
    showFox, themeConfig: THEMES.cosmos, themeMode: 'dark', dockApps: [],
    widgets: [], widgetSpots: {}, quietLine: false, companions: [],
    onOpenApp: noop, onOpenDrawer: noop, onLock: noop, onThemeChange: noop,
  }));
  assert.match(home(true), /data-place="home".*?bytelight-dock /s);
  assert.doesNotMatch(home(false), /Pet the fox/);
});
