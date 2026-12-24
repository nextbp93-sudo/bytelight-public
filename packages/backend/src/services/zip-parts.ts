// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PROJECT_ROOT } from '../config.js';
import { MAX_ZIP_SIZE, ensureFilesDir } from './files.js';

export const PART = 1024 * 1024;
const dir = join(PROJECT_ROOT, 'data', 'zip-inbox');
const lifetime = 15 * 60_000;
type Transfer = {
  path: string; fileId: string; size: number; received: number;
  lastDigest: string; expires: number;
};
const active = new Map<string, Transfer>();
let initialized = false;

function expire() {
  for (const [key, t] of active) {
    if (Date.now() >= t.expires) {
      rmSync(t.path, {force:true});
      active.delete(key);
    }
  }
}
function prepare() {
  if (initialized) return;
  mkdirSync(dir, {recursive:true, mode:0o700});
  // Single app process. Sweep partial uploads left by an earlier restart.
  for (const name of readdirSync(dir)) {
    if (/^[a-f0-9-]{36}\.part$/.test(name)) rmSync(join(dir,name), {force:true});
  }
  setInterval(() => {
    try { expire(); } catch { console.warn('ZIP inbox cleanup failed'); }
  }, 60_000).unref();
  initialized = true;
}

// Sequential offsets and a digest of the last part make retries idempotent,
// including a lost response after the final rename. Never use client paths.
export function acceptPart(key: string, offset: number, size: number, body: Buffer) {
  if (size > MAX_ZIP_SIZE) return {status:413, error:'ZIP limit is 200 MB.'};
  if (!/^[a-f0-9-]{36}$/.test(key) || !Number.isSafeInteger(offset) || offset < 0 ||
      offset % PART || !Number.isSafeInteger(size) || size <= offset ||
      !Buffer.isBuffer(body) || body.length !== Math.min(PART, size - offset)) {
    return {status:400, error:'Invalid ZIP part.'};
  }
  prepare();
  expire();
  let t = active.get(key);
  if (!t && offset === 0) {
    if (active.size >= 128 || [...active.values()].filter(x => x.received < x.size).length >= 4)
      return {status:429, error:'ZIP inbox busy. Please wait before retrying.'};
    const fileId = randomUUID();
    t = {path:join(dir, fileId + '.part'), fileId, size, received:0, lastDigest:'', expires:0};
    active.set(key,t);
  }
  const digest = createHash('sha256').update(body).digest('hex');
  if (!t || size !== t.size || (offset !== t.received &&
      (offset + body.length !== t.received || digest !== t.lastDigest))) {
    return {status:409,error:'ZIP transfer changed or expired. Please attach again.'};
  }
  if (offset === t.received) {
    try {
      appendFileSync(t.path, body, {flag:offset ? 'a' : 'wx', mode:0o600});
      t.received += body.length;
      t.lastDigest = digest;
      if (t.received === size) {
        ensureFilesDir();
        if (statSync(t.path).size !== size) throw new Error('Truncated ZIP');
        renameSync(t.path, join(PROJECT_ROOT, 'data', 'files', t.fileId + '.zip'));
      }
    } catch (error) {
      active.delete(key);
      rmSync(t.path, {force:true});
      throw error;
    }
  }
  t.expires = Date.now() + lifetime;
  return {status:200, received:t.received, fileId:t.received === size ? t.fileId : undefined};
}
