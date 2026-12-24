// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadArchive } from './archive-upload';

function start(ms = 1000) {
  const events: string[] = [];
  const file = new File(['zip'], 'direct.zip', {type:'application/zip'});
  const xhr = {
    upload: {} as XMLHttpRequestUpload, status: 200, response: {fileId:'saved'},
    open(method:string, path:string) { assert.deepEqual([method,path], ['POST','/api/files']); },
    setRequestHeader(k:string,v:string) { assert.deepEqual([k,v], ['x-csrf-token','token']); },
    send(body:FormData) { assert.equal(body.get('file'), file); },
    abort() { events.push('aborted'); },
  } as unknown as XMLHttpRequest;
  const controller = new AbortController();
  const result = uploadArchive(file, file.name, 'token', s => events.push(s), controller.signal, xhr, ms);
  return {xhr,events,controller,result};
}
test('ZIP sends the original File, shows progress and waits for a server id', async () => {
  const {xhr,events,result} = start();
  xhr.upload.onprogress!({lengthComputable:true,loaded:1,total:2} as ProgressEvent);
  xhr.upload.onload!({} as ProgressEvent);
  assert.deepEqual(events,['Starting','50%','Saving']);
  xhr.onload!({} as ProgressEvent);
  assert.equal(await result, 'saved');
});
test('stalls and cancel both release the picker', async () => {
  const a = start(10);
  await assert.rejects(a.result,/stalled/);
  assert.ok(a.events.includes('aborted'));
  const b = start();
  b.controller.abort();
  await assert.rejects(b.result,/cancelled/);
  assert.ok(b.events.includes('aborted'));
});
test('a rejection or login page cannot become an attachment', async () => {
  for (const status of [413,200]) {
    const {xhr,result} = start();
    Object.assign(xhr,{status,response:status===413?{error:'Too large'}:null});
    xhr.onload!({} as ProgressEvent);
    await assert.rejects(result,status===413?/Too large/:/confirm/);
  }
});
