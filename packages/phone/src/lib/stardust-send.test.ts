import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StardustSend } from '../components/StardustSend';
import { SEND_ICONS } from './sendIcons';

test('plane and star are decorative; no twinkle until a press', () => {
  const idle = renderToStaticMarkup(createElement(StardustSend, { presses: 0 }));
  assert.match(idle, /stardust-plane/);
  assert.match(idle, /aria-hidden="true"/);
  assert.doesNotMatch(idle, /star-flash/);
  assert.match(renderToStaticMarkup(createElement(StardustSend, { presses: 1 })), /star-flash/);
});

test('selected send symbols keep the star without a second plane over them', () => {
  for (const { id } of SEND_ICONS.slice(1)) {
    const html = renderToStaticMarkup(createElement(StardustSend, { id, presses: 1 }));
    assert.doesNotMatch(html, /stardust-plane/);
    assert.match(html, /lucide/);
    assert.match(html, /star-flash/);
  }
});
