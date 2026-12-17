import { api } from '../bytelight/api';

// Artwork stays in the pack catalog. Only its stable ID and position travel
// through phone settings. No message text, letter contents or image data.
export type Stamp = { id: string; x: number; y: number };
const prefix = 'phone.stamps.v1.';
const empty: Stamp[] = [];
const stamps = new Map<string, Stamp[]>();
const listeners = new Set<() => void>();
const writing = new Set<string>();
let loading: Promise<void> | undefined;
let loaded = false;
let generation = 0;
export const readStamps = (target: string) => stamps.get(target) ?? empty;

/** Apply the server's authoritative placement immediately over the live socket. */
export function applyStampsUpdate(target: string, value: unknown): void {
  stamps.set(target, parseStamps(value));
  loaded = true;
  generation++;
  notify();
}

export function parseStamps(raw: unknown): Stamp[] {
  try {
    const items = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(items)) return [];
    return items.filter(p => p && typeof p.id === 'string' && p.id.length <= 128 &&
      [p.x,p.y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)).slice(0, 6);
  } catch { return []; }
}

function notify() { for (const cb of listeners) cb(); }
export function restoreStamps(): Promise<void> {
  if (loading) return loading;
  const start = generation;
  loading = (async () => {
    const res = await api.get('/api/settings');
    if (!res.ok) throw Error('Cannot load stickers');
    const {config} = await res.json();
    if (!config || typeof config !== 'object') throw Error('Bad settings response');
    if (generation !== start || writing.size) return;
    stamps.clear();
    for (const key of Object.keys(config)) {
      if (key.startsWith(prefix)) stamps.set(key.slice(prefix.length), parseStamps(config[key]));
    }
    loaded = true;
    notify();
  })().finally(() => { loading = undefined; });
  return loading;
}
function refresh() { if (!document.hidden) void restoreStamps().catch(() => {}); }
export function subscribeStamps(cb: () => void) {
  listeners.add(cb);
  if (listeners.size === 1) {
    document.addEventListener('visibilitychange', refresh);
    refresh();
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size) document.removeEventListener('visibilitychange', refresh);
  };
}
export async function saveStamps(target: string, before: Stamp[], next: Stamp[]) {
  if (!loaded) await restoreStamps();
  if (writing.has(target) || JSON.stringify(readStamps(target)) !== JSON.stringify(before))
    throw Error('Stickers changed. Try again.');
  writing.add(target);
  generation++;
  try {
    const res = await api.put('/api/settings', {key: prefix + target, value: JSON.stringify(next)});
    if (!res.ok) throw Error('Could not save sticker');
    stamps.set(target, next);
    notify();
  } finally { generation++; writing.delete(target); }
}
