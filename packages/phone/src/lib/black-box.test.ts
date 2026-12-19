import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const component = readFileSync(new URL('../components/BlackBoxApp.tsx', import.meta.url), 'utf8');
const registry = readFileSync(new URL('./apps.ts', import.meta.url), 'utf8');
const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');

test('the Black Box is launchable and raises a real conversation curtain', () => {
  assert.match(registry, /id: 'blackbox'.+screen: 'blackbox'/);
  assert.match(app, /osState === 'blackbox'/);
  assert.match(app, /sendUserMessageToThread\(threadId, blackBoxOpeningMessage\(prompt\)/);
  assert.match(component, /Places, please/);
  assert.match(component, /unless I call “End scene.”/);
});
