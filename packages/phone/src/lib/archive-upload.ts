// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
// Send the Files picker object directly. Unlike fetch, XHR reports uploaded bytes.
export function uploadArchive(
  file: File, name: string, csrf: string | null, report: (phase: string) => void,
  signal: AbortSignal, xhr = new XMLHttpRequest(), idleMs = 90000,
): Promise<string> {
  if (file.size > 1024 * 1024) return uploadParts(file, csrf, report, signal);
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout>;
    let done = false;
    const finish = (error?: string, id?: string) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      if (error) reject(new Error(error));
      else resolve(id!);
    };
    const stop = (reason: string) => {
      finish(reason);
      xhr.abort();
    };
    const cancel = () => stop('Upload cancelled.');
    const progress = (phase: string) => {
      if (done) return;
      report(phase);
      clearTimeout(timer);
      timer = setTimeout(() => stop('Upload stalled at ' + phase + '. Please try again.'), idleMs);
    };
    if (signal.aborted) return cancel();
    xhr.upload.onprogress = e => progress(e.lengthComputable && e.total
      ? Math.floor(100 * e.loaded / e.total) + '%' : 'Uploading');
    xhr.upload.onload = () => progress('Saving');
    xhr.open('POST', '/api/files');
    xhr.responseType = 'json';
    if (csrf) xhr.setRequestHeader('x-csrf-token', csrf);
    xhr.onerror = () => finish('Connection lost during upload. Please try again.');
    xhr.onabort = () => finish('Upload cancelled.');
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        finish(xhr.response?.error || 'ZIP upload failed (' + xhr.status + ').');
      } else if (typeof xhr.response?.fileId !== 'string' || !xhr.response.fileId) {
        finish('Home could not confirm the upload. Please check your connection.');
      } else finish(undefined, xhr.response.fileId);
    };
    const form = new FormData();
    if (file.name === name) form.append('file', file);
    else form.append('file', file, name);
    signal.addEventListener('abort', cancel, {once:true});
    progress('Starting');
    try { xhr.send(form); } catch { finish('Could not read this ZIP. Try a local copy.'); }
  });
}

class StopUpload extends Error {}

// Only hold one slice in JS memory. A new selection always gets a new key;
// a retry inside this transfer uses the same key, offset and bytes.
export async function uploadParts(
  file: File, csrf: string | null, report: (phase: string) => void,
  signal: AbortSignal, send: (url:string, init:RequestInit) => Promise<Response> = window.fetch.bind(window),
): Promise<string> {
  const key = crypto.randomUUID();
  const unit = 1024 * 1024;
  const headers = new Headers({'Content-Type':'application/octet-stream'});
  if (csrf) headers.set('x-csrf-token',csrf);
  for (let offset = 0; offset < file.size; offset += unit) {
    const end = Math.min(offset + unit, file.size);
    const percent = Math.floor(offset * 100 / file.size) + '%';
    let bytes: ArrayBuffer | undefined;
    for (let attempt = 0; attempt < 4; attempt++) {
      if (signal.aborted) throw new Error('Upload cancelled.');
      report(attempt ? percent + ' · Retry ' + attempt + '/3' : percent);
      const controller = new AbortController();
      const cancel = () => controller.abort();
      signal.addEventListener('abort', cancel, {once:true});
      const timer = setTimeout(cancel, 30000);
      try {
        const interrupted = new Promise<never>((_, reject) =>
          controller.signal.addEventListener('abort', () => reject(new Error('Interrupted')), {once:true}));
        if (attempt) await Promise.race([new Promise(r => setTimeout(r, 500 * 2 ** attempt)), interrupted]);
        bytes ??= await Promise.race([file.slice(offset,end).arrayBuffer(), interrupted]);
        if (bytes.byteLength !== end - offset) throw new StopUpload('Incomplete read. Try a local copy.');
        const res = await send('/api/files/zip-part/' + key + '/' + offset + '/' + file.size, {
          method:'POST', credentials:'same-origin', headers, body:bytes, signal:controller.signal,
        });
        const data = await res.json().catch(() => null);
        if (res.status >= 500 || res.status === 408) throw new Error('Temporary server error');
        if (!res.ok) throw new StopUpload(data?.error || 'Upload stopped (' + res.status + ').');
        if (data?.received !== end) throw new StopUpload('Home could not confirm this part.');
        if (end === file.size) {
          if (!data.fileId || typeof data.fileId !== 'string') throw new StopUpload('Missing ZIP confirmation.');
          return data.fileId;
        }
        break;
      } catch (err) {
        if (signal.aborted) throw new Error('Upload cancelled.');
        if (err instanceof StopUpload) throw err;
        if (attempt === 3) throw new Error((bytes ? 'Transfer interrupted' : 'Could not read file') + ' at ' + percent + ' after 3 retries.');
      } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort',cancel);
      }
    }
  }
  throw new Error('Empty ZIP.');
}
