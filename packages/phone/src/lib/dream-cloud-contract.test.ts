import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bubble = readFileSync(new URL('../components/MessageBubble.tsx', import.meta.url), 'utf8');
const speakers = readFileSync(new URL('../components/SpeakerBubbles.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

test('ordinary and per-speaker messages opt into the dream-cloud silhouette', () => {
  assert.match(bubble, /data-cloud=/);
  assert.match(speakers, /data-cloud="true"/);
});

test('dream clouds clip the real bubble paint rather than replacing its opacity', () => {
  assert.match(css, /\.bytelight-message-bubble\[data-cloud='true'\]/);
  assert.match(css, /-webkit-mask:/);
  assert.match(css, /radial-gradient/);
  assert.doesNotMatch(css, /\.bytelight-message-bubble\[data-cloud='true'\][^{]*\{[^}]*background:/s);
});

