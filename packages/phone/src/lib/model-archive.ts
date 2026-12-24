// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
export const archiveLimit = 200 * 1024 * 1024;
const tooLarge = 'ZIP limit is 200 MB. Try a smaller export.';

export async function modelArchive(file: File): Promise<File> {
  if (!/\.(glb|fbx)$/i.test(file.name)) return file;
  if (!file.size) throw new Error('This model is empty. Download it again.');
  if (file.size > archiveLimit) throw new Error(tooLarge);
  // Reuse the private ZIP upload. Store without compression to avoid
  // spending seconds compressing already encoded textures on the phone.
  const { zipSync } = await import('fflate');
  const name = file.name.replace(/[\\/\x00-\x1f]/g, '_');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const zip = zipSync({ [name]: bytes }, { level: 0 });
  if (zip.length > archiveLimit) throw new Error(tooLarge);
  return new File([zip.buffer as ArrayBuffer], name + '.zip', {type:'application/zip'});
}
