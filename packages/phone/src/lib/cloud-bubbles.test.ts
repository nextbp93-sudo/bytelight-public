import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const bubble = readFileSync(new URL('../components/MessageBubble.tsx', import.meta.url), 'utf8');
const speakers = readFileSync(new URL('../components/SpeakerBubbles.tsx', import.meta.url), 'utf8');

test('ordinary message bubbles use directional cloud silhouettes', () => {
  assert.match(
    css,
    /\.bytelight-message-bubble\[data-cloud='left'\][\s\S]*?border-radius:\s*26px 34px 30px 14px \/ 22px 30px 26px 16px !important;/,
  );
  assert.match(
    css,
    /\.bytelight-message-bubble\[data-cloud='right'\][\s\S]*?border-radius:\s*34px 26px 14px 30px \/ 30px 22px 16px 26px !important;/,
  );
  assert.match(bubble, /data-cloud=\{cloudSide\}/);
  assert.match(speakers, /data-cloud="left"/);
});

test('cloud corners stay calm on narrow phones and do not reshape split wrappers', () => {
  assert.match(css, /@media \(max-width: 390px\)[\s\S]*?\[data-cloud='left'\][\s\S]*?border-radius:\s*23px 30px 27px 12px \/ 20px 27px 23px 14px !important;/);
  assert.doesNotMatch(css, /\.bytelight-message-bubble\s*\{[^}]*border-radius:/);
});
