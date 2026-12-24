// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
// Saving a picture from chat asks the house for the file with ?download=1.
// A WebView, and a browser link with no download attribute, decide what to do
// from the response, so without Content-Disposition: attachment the picture is
// shown in place and nothing is saved. These pin the house half of that.
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'node:net';

const { saveFile, deleteFile } = await import('../services/files.js');
const { createFilesRoutes } = await import('./files-routes.js');

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6300010000050001', 'hex');

async function withServer(fn: (base: string, fileId: string) => Promise<void>): Promise<void> {
  const { fileId } = saveFile(PNG, 'pic.png', 'image/png');
  const app = express();
  app.use(createFilesRoutes());
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${port}`, fileId);
  } finally {
    server.close();
    deleteFile(fileId);
  }
}

test('a plain request still shows the file in place', async () => {
  await withServer(async (base, id) => {
    const res = await fetch(`${base}/files/${id}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-disposition'), null);
  });
});

test('?download=1 hands the file back as an attachment', async () => {
  await withServer(async (base, id) => {
    const res = await fetch(`${base}/files/${id}?download=1`);
    assert.equal(res.status, 200);
    const cd = res.headers.get('content-disposition') ?? '';
    assert.match(cd, /^attachment;/);
    assert.match(cd, new RegExp(`filename="${id}\\.png"`));
  });
});

test('a requested name is used, and cannot break out of the header', async () => {
  await withServer(async (base, id) => {
    const res = await fetch(`${base}/files/${id}?download=1&name=${encodeURIComponent('../"evil"\\\r\nX-Bad: 1.png')}`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-bad'), null);
    const cd = res.headers.get('content-disposition') ?? '';
    assert.match(cd, /^attachment; filename="[^"\\/]*"; filename\*=UTF-8''/);
  });
});

test('short chat videos are stored with a video content type', () => {
  const clip = saveFile(Buffer.from('small-video'), 'love-you.mov', 'video/quicktime');
  try {
    assert.equal(clip.contentType, 'video');
    assert.equal(clip.mimeType, 'video/quicktime');
  } finally {
    deleteFile(clip.fileId);
  }
});

test('Home accepts a Meshy-sized ZIP and explains size limits', async () => {
  await withServer(async base => {
    async function upload(size: number, name: string, type: string) {
      const form = new FormData();
      form.append('file', new Blob([new ArrayBuffer(size)], { type }), name);
      return fetch(base + '/files', { method: 'POST', body: form });
    }
    const res = await upload(200 * 1024 * 1024, 'character.zip', 'application/zip');
    assert.equal(res.status, 200);
    const { fileId, size } = await res.json();
    try {
      assert.equal(size, 200 * 1024 * 1024);
      const saved = await fetch(base + '/files/' + fileId);
      assert.equal(saved.headers.get('content-type'), 'application/zip');
      let received = 0;
      const reader = saved.body!.getReader();
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        received += chunk.value.byteLength;
      }
      assert.equal(received, size);
    } finally {
      deleteFile(fileId);
    }
    for (const [limit, name, type] of [[10, 'pic.png', 'image/png'], [200, 'big.zip', 'application/zip']] as const) {
      const rejected = await upload(limit * 1024 * 1024 + 1, name, type);
      assert.equal(rejected.status, 413);
      assert.match((await rejected.json()).error, new RegExp(limit + ' MB'));
    }
  });
});

test('ZIP parts survive lost replies without duplicating bytes or publishing partial files', async () => {
  await withServer(async base => {
    const unit = 1024 * 1024;
    const id = crypto.randomUUID();
    const send = (offset: number, data: Buffer, size = unit + 3) =>
      fetch(base + '/files/zip-part/' + id + '/' + offset + '/' + size, {
        method: 'POST', headers: {'Content-Type':'application/octet-stream'}, body: new Uint8Array(data),
      });
    const first = Buffer.alloc(unit, 7);
    const last = Buffer.from('end');
    assert.equal((await send(0, first, 200 * unit + 1)).status, 413);
    assert.equal((await send(unit, last)).status, 409);
    assert.equal((await send(0, last)).status, 400);
    for (let i = 0; i < 2; i++) assert.deepEqual(await (await send(0, first)).json(), {received:unit});
    assert.equal((await send(0, Buffer.alloc(unit))).status, 409);
    const result = await (await send(unit, last)).json();
    assert.ok(result.fileId);
    try {
      assert.deepEqual(await (await send(unit, last)).json(), result);
      const saved = await fetch(base + '/files/' + result.fileId);
      assert.deepEqual(Buffer.from(await saved.arrayBuffer()), Buffer.concat([first,last]));
    } finally { deleteFile(result.fileId); }
  });
});
