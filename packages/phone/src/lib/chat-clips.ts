// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
export function clipType(f: File): string {
  const ext = f.name.split('.').pop()?.toLowerCase();
  if (f.type.startsWith('audio/') || ext === 'm4a') return '';
  if (ext === 'mp4' || ext === 'm4v') return 'video/mp4';
  if (ext === 'mov') return 'video/quicktime';
  if (ext === 'webm') return 'video/webm';
  return ['video/mp4','video/quicktime','video/webm','video/x-m4v'].includes(f.type) ? f.type : '';
}

export function splitClips(files: File[]) {
  const media: File[] = [];
  const docs: File[] = [];
  for (const file of files) {
    // Even unsupported video must never enter file.text() and the chat frame.
    const video = clipType(file) || (file.type.startsWith('video/') && !/\.m4a$/i.test(file.name));
    (video ? media : docs).push(file);
  }
  return {media, docs};
}
