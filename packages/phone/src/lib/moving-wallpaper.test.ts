// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVING_MAX_BYTES, movingKindOf } from './moving-wallpaper.js';

test('videos play as video; GIFs and animated WebPs play as pictures; stills are refused', () => {
  assert.equal(movingKindOf({ name: 'waterfall.mp4', type: 'video/mp4' }), 'video');
  assert.equal(movingKindOf({ name: 'waterfall.webm', type: '' }), 'video'); // Android often sends no type
  assert.equal(movingKindOf({ name: 'IMG_0001.MOV', type: 'video/quicktime' }), 'video');
  assert.equal(movingKindOf({ name: 'sparkle.gif', type: 'image/gif' }), 'image');
  assert.equal(movingKindOf({ name: 'loop.webp', type: '' }), 'image');
  assert.equal(movingKindOf({ name: 'photo.jpg', type: 'image/jpeg' }), null);
  assert.equal(movingKindOf({ name: 'notes.txt', type: 'text/plain' }), null);
});

test('the size limit is 20 MB', () => {
  assert.equal(MOVING_MAX_BYTES, 20 * 1024 * 1024);
});

import localforage from 'localforage';
import * as motion from './moving-wallpaper.js';

test('lock loop is independent, discard restores it and apply keeps removal', async (t) => {
  const files = new Map<string, unknown>();
  t.mock.method(localforage, 'getItem', async (key: string) => files.get(key));
  t.mock.method(localforage, 'setItem', async (key: string, value: unknown) => files.set(key, value));
  t.mock.method(localforage, 'removeItem', async (key: string) => files.delete(key));
  const clip = (name: string): motion.StoredMoving => ({ blob: new Blob([name]), kind: 'video', name, type: 'video/mp4' });
  await motion.restoreMovingFile(clip('home'));
  await motion.lockMotion.restoreMovingFile(clip('lock'));
  await motion.beginMovingDraft();
  await motion.lockMotion.restoreMovingFile(clip('new'));
  await motion.discardMovingDraft();
  assert.equal((await motion.lockMotion.readMovingFile())?.name, 'lock');
  await motion.beginMovingDraft();
  await motion.lockMotion.removeMovingWallpaper();
  motion.commitMovingDraft();
  assert.equal(await motion.lockMotion.readMovingFile(), null);
  assert.equal((await motion.readMovingFile())?.name, 'home');
  await motion.removeMovingWallpaper();
});
