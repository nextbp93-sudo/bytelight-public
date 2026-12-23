// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { modelArchive } from './model-archive';

for (const name of ['Tub.GLB','Étagère.fbx']) {
  test(name + ' reaches ZIP upload intact without text decoding', async () => {
    const bytes = new Uint8Array([0,255,88,128,0]);
    const file = new File([bytes], name, {type:'application/octet-stream'});
    const zip = await modelArchive(file);
    assert.equal(zip.name, name + '.zip');
    assert.equal(zip.type, 'application/zip');
    assert.deepEqual(unzipSync(new Uint8Array(await zip.arrayBuffer()))[name], bytes);
  });
}
test('ordinary documents and ZIPs pass through, bad model sizes fail early', async () => {
  for (const name of ['notes.txt','room.zip']) {
    const f = new File(['data'], name);
    assert.equal(await modelArchive(f), f);
  }
  await assert.rejects(modelArchive(new File([], 'empty.glb')), /empty/);
  await assert.rejects(modelArchive({name:'big.fbx', size:100663297} as File), /96 MB/);
});

test('56.5 MB bathtub fits with ZIP overhead', async () => {
  const file = new File([new Uint8Array(56500000)], 'clawfoot_bathtub_3d.glb');
  const zip = await modelArchive(file);
  assert.ok(zip.size > file.size && zip.size <= 96 * 1024 * 1024);
});
