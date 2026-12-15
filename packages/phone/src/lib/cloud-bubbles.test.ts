import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');
const bubble = readFileSync(new URL('../components/MessageBubble.tsx', import.meta.url), 'utf8');
const speakers = readFileSync(new URL('../components/SpeakerBubbles.tsx', import.meta.url), 'utf8');
const cloud = readFileSync(new URL('../../public/message-cloud-mask.svg', import.meta.url), 'utf8');

test('ordinary message bubbles use a genuinely scalloped cloud silhouette', () => {
  assert.match(css, /\.bytelight-message-bubble\[data-cloud\][\s\S]*?-webkit-mask-image:\s*url\('\/message-cloud-mask\.svg'\);/);
  assert.match(css, /mask-size:\s*100% 100%;/);
  assert.ok((cloud.match(/C/g) ?? []).length >= 10, 'cloud outline needs real curved lobes');
  assert.match(cloud, /preserveAspectRatio="none"/);
  assert.match(bubble, /data-cloud=\{cloudSide\}/);
  assert.match(speakers, /data-cloud="left"/);
});

test('cloud masks do not reshape split wrappers or system furniture', () => {
  assert.match(css, /data-cloud[^}]*mask-image/);
  assert.doesNotMatch(css, /\.bytelight-message-bubble\s*\{[^}]*border-radius:/);
  assert.doesNotMatch(css, /\.bytelight-message-bubble\s*\{[^}]*mask-image:/);
});
