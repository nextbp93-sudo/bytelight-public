import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const bubble = readFileSync(new URL('../components/MessageBubble.tsx', import.meta.url), 'utf8');
const speakers = readFileSync(new URL('../components/SpeakerBubbles.tsx', import.meta.url), 'utf8');

test('ordinary messages paint puffy scallops on a separate shell', () => {
  assert.match(bubble, /data-scallop=\{scallopSide\}/);
  assert.match(bubble, /scallopSide && 'bytelight-scallop-shell'/);
  assert.match(css, /\.bytelight-scallop-shell\[data-scallop\]::after/);
  assert.match(css, /--scallop-radius:\s*10px/);
  assert.match(css, /radial-gradient[\s\S]*repeat-x[\s\S]*repeat-y/);
});

test('the readable bubble is not masked or reshaped', () => {
  const scallopRules = css.slice(css.indexOf('/* Puffy scalloped message trim'));
  assert.doesNotMatch(scallopRules, /clip-path|mask(?:-image)?:/);
  assert.match(bubble, /!isSplit && "overflow-hidden"/);
  assert.match(speakers, /bytelight-message-bubble bytelight-scallop-shell/);
});
