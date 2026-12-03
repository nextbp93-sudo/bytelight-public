import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('an explicit System Font is pinned at the phone root after appearance typography', () => {
  const app = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
  assert.match(app, /const systemFontOverride = appSettings\.fontFamily === 'font-serif'/);
  assert.match(app, /fontFamily: systemFontOverride/);
});
