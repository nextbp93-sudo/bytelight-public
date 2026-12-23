import test from 'node:test';
import assert from 'node:assert/strict';
import { isAppleTouch, sharePicture } from './picture-save';

test('iPhone and desktop-mode iPad use the viewer, not Android or Mac', () => {
  assert.ok(isAppleTouch('iPhone', 5));
  assert.ok(isAppleTouch('MacIntel', 5));
  assert.ok(!isAppleTouch('MacIntel', 0));
  assert.ok(!isAppleTouch('Linux Android', 5));
});

test('share original file only, cancel quietly, never navigate on failure', async () => {
  const get = async (src: string) => {
    assert.equal(src, '/original');
    return new Response('image bytes', {headers: {'Content-Type':'image/png'}});
  };
  let file: File | undefined;
  const result = await sharePicture('/original', {share: async data => { file = data?.files?.[0]; }}, get);
  assert.equal(result, true);
  assert.equal(await file?.text(), 'image bytes');
  assert.equal(file?.name, 'Bytelight.png');
  for (const name of ['AbortError','NotAllowedError']) {
    assert.equal(await sharePicture('/original', {share: async () => { throw new DOMException('', name); }}, get), name === 'AbortError');
  }
  assert.equal(await sharePicture('/original', {}, get), false);
  assert.equal(await sharePicture('/original', {share: async () => {}}, async () => new Response('not a picture')), false);
});
