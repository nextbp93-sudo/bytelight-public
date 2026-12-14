import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const settings = readFileSync(new URL('../components/SettingsDashboard.tsx', import.meta.url), 'utf8');
const editor = readFileSync(new URL('../components/AppearanceStudio.tsx', import.meta.url), 'utf8');

test('render-only previews are excluded from both local and server persistence', () => {
  assert.match(app, /const theme = previewTheme \?\? storedTheme/);
  assert.match(app, /localforage\.setItem\('bytelight_theme', storedTheme\)/);
  assert.match(app, /const themeForLocalStorage = themeFirstPaintCache\(storedTheme\)/);
  assert.match(app, /syncStateRef\.current = \{ theme: storedTheme, appSettings, contacts \}/);
  assert.doesNotMatch(app, /syncStateRef\.current = \{ theme, appSettings, contacts \}/);
  assert.match(app, /pushSetup\(\{ theme: next, appSettings, contacts \}/);
});

test('the Advanced appearance editor keeps draft controls and explicit apply (retired from Settings 2026-12-14)', () => {
  assert.equal((settings.match(/<AppearancePreview\b/g) || []).length, 0);
  assert.equal((settings.match(/<AppearanceStudio\b/g) || []).length, 0);
  assert.doesNotMatch(settings, /<DesktopLookQuickCard\b/);
  assert.doesNotMatch(settings, /How's the vibe looking\?/);
  assert.match(editor, /onApplyTheme\(draft\)/);
  assert.match(app, /onThemeReplace=\{applyThemeDurably\}/);
  assert.match(app, /await localforage\.setItem\('bytelight_theme', next\)[\s\S]*?setTheme\(next\)[\s\S]*?await pushSetup\(\{ theme: next, appSettings, contacts \}/);
  assert.match(editor, /const result = await onApplyTheme\(draft\)/);
  assert.match(editor, /onPreviewChange\(undefined\)/);
  assert.match(app, /if \(!showSettings\) setPreviewTheme\(undefined\)/);
});

test('web push keeps the repaired web lane without replacing the native FCM controls', () => {
  assert.match(settings, /if \(Capacitor\.isNativePlatform\(\)\)/);
  assert.match(settings, /PushNotifications\.addListener\("registration"/);
  assert.match(settings, /await subscribeWebPush\(\)/);
  assert.match(settings, /await unsubscribeWebPush\(\)/);
  assert.match(settings, /Capacitor\.isNativePlatform\(\) \|\| webPushSupported\(\)/);
});
