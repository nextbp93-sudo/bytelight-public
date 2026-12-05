// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { migrateAppIds, APPS } from './apps';

test('memory fold: three legacy tiles collapse into ONE memory tile', () => {
  assert.deepEqual(
    migrateAppIds(['messages', 'cortex', 'memoryblocks', 'selfknowledge', 'journal']),
    ['messages', 'memory', 'journal'],
  );
});

test('legacy memory tile drops when a canonical memory tile already exists', () => {
  assert.deepEqual(migrateAppIds(['memory', 'cortex', 'journal']), ['memory', 'journal']);
});

test('every alias target and registry screen is a real registered app', () => {
  const ids = new Set(APPS.map((a) => a.id));
  for (const target of migrateAppIds(['gif', 'cortex', 'memoryblocks', 'selfknowledge'])) {
    assert.ok(ids.has(target), `alias target ${target} missing from APPS`);
  }
});

test('the retired standalone tiles are gone from the registry', () => {
  const ids = new Set(APPS.map((a) => a.id));
  for (const retired of ['cortex', 'memoryblocks', 'selfknowledge', 'gif', 'radar']) {
    assert.ok(!ids.has(retired), `retired tile ${retired} still in APPS`);
  }
});

test('X-Ray stays its own Apps-drawer tile and keeps its saved place', () => {
  const xray = APPS.find((a) => a.id === 'xray');
  assert.ok(xray, 'X-Ray is in the registry');
  assert.ok(!xray.dock, 'X-Ray is not on the home-screen dock');
  assert.deepEqual(migrateAppIds(['messages', 'xray', 'agent']), ['messages', 'xray', 'agent'], 'a saved xray slot is not rewritten');
});

test('every room uses its real painterly artwork path or an intentional icon fallback', () => {
  for (const app of APPS) {
    const expected = app.id === 'drawer' ? '/room-icons/drawer.svg'
      : app.id === 'yulecabinet' ? '/room-icons/yulecabinet.svg'
      : app.id === 'rook' ? '/room-icons/rook.svg'
      : app.id === 'theater' ? undefined
      : `/room-icons/${app.id}.png`;
    assert.equal(app.artIcon, expected, `${app.id} artwork path drifted`);
  }
});

test('Pigeon Post has Jaclyn\'s real room artwork, not a broken-image fallback', () => {
  const pigeon = APPS.find((app) => app.id === 'pigeonpost');
  assert.equal(pigeon?.artIcon, '/room-icons/pigeonpost.png');
  assert.ok(existsSync(fileURLToPath(new URL('../../public/room-icons/pigeonpost.png', import.meta.url))), 'Pigeon Post artwork is missing');
});
