// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
// Send the Files picker object directly. Unlike fetch, XHR reports uploaded bytes.
export function uploadArchive(
  file: File, name: string, csrf: string | null, report: (phase: string) => void,
  signal: AbortSignal, xhr = new XMLHttpRequest(), idleMs = 90000,
): Promise<string> {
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
