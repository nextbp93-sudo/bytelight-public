// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { splitClips, clipType } from './chat-clips';

test('Files splits video before reading documents, including untyped iPhone clips', () => {
  const mov = new File(['clip'], 'IMG.MOV');
  const mp4 = new File(['clip'], 'clip.mp4', {type:'video/mp4'});
  const txt = new File(['note'], 'note.txt');
  const voice = new File(['voice'], 'voice.webm', {type:'audio/webm'});
  const other = new File(['clip'], 'other.avi', {type:'video/avi'});
  assert.deepEqual(splitClips([mov,txt,mp4,voice,other]), {media:[mov,mp4,other], docs:[txt,voice]});
  assert.equal(clipType(mov), 'video/quicktime');
  assert.equal(clipType(voice), '');
  assert.equal(clipType(other), '');
});
