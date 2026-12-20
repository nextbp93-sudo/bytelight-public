import { performances, type Performance } from '@bytelight/shared';
type History = Parameters<typeof performances>[0];
export type Playbill = Performance & { stills: string[] };

export function playbills(history: (History[number] & {content_type?: string})[]): Playbill[] {
  // The dialogue ends at curtain; Studio stills may arrive afterwards.
  // A new draw always closes the previous photo window.
  const art = new Map<string, Set<string>>();
  let current: Set<string> | undefined;
  for (const m of history) {
    if (m.platform !== 'web') continue;
    if (m.role === 'user' && (m.metadata?.blackBox || m.content.startsWith('🎭 THE BLACK BOX ·'))) {
      current = new Set();
      art.set(m.id, current);
    }
    if (!m.deleted_at && m.content_type === 'image' && m.role === 'companion'
      && m.metadata?.source === 'image_gen' && /^\/api\/files\/[a-z0-9-]+$/i.test(m.content)) {
      current?.add(m.content);
    }
  }
  return performances(history.filter(m => m.content_type !== 'image' && m.metadata?.source !== 'image_gen_pending'))
    .filter(show => show.ended).reverse()
    .map(show => ({...show, stills: Array.from(art.get(show.id) ?? [])}));
}
