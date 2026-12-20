// Derive both views from the same chronological, undeleted chat history.
export interface Performance {
  id: string;
  started: string;
  updated: string;
  ended: boolean;
  cards: { setting: string; roles: string; problem: string; words: string[]; spice?: boolean };
  lines: { actor: string; text: string }[];
}
interface Entry {
  id: string; created_at: string; content: string; role: string; platform: string;
  metadata: Record<string, unknown> | null; deleted_at?: string | null;
}
const curtain = /(?:^|\n)\s*[*_(\[]*\s*(?:and\s+)?end\s+scene[\s.!…*_🎭)\]]*$/iu;

export function performances(entries: Entry[]): Performance[] {
  const shows: Performance[] = [];
  let show: Performance | undefined;
  for (const m of entries) {
    if (m.deleted_at || m.platform !== 'web' || typeof m.content !== 'string') continue;
    const player = m.role === 'user';
    if (player && (m.metadata?.blackBox || m.content.startsWith('🎭 THE BLACK BOX ·'))) {
      show = undefined;
      const c = m.metadata?.blackBox as Performance['cards'] | undefined;
      if (!c || ![c.setting,c.roles,c.problem].every(x => typeof x === 'string')
        || !Array.isArray(c.words) || !c.words.every(x => typeof x === 'string')) continue;
      show = { id:m.id, started:m.created_at, updated:m.created_at, ended:false,
        cards:{setting:c.setting, roles:c.roles, problem:c.problem, words:c.words, spice:c.spice === true}, lines:[] };
      shows.push(show);
      continue;
    }
    if (!show || (!player && m.role !== 'companion') || m.metadata?.source === 'autonomous') continue;
    const end = player && curtain.test(m.content);
    const text = (end ? m.content.replace(curtain,'') : m.content).trim();
    if (text) show.lines.push({ actor:player ? 'Jaclyn' : 'Ash', text });
    show.updated = m.created_at;
    if (end) { show.ended = true; show = undefined; }
  }
  return shows;
}

interface Room {
  threadName: string; threadType: string; platform: string; isAutonomous?: boolean;
  audience?: { kind: string };
}
export function privateHome(room: Room) {
  return room.threadName === 'Home' && room.threadType === 'named' && room.platform === 'web'
    && !room.isAutonomous && (!room.audience || room.audience.kind === 'owner');
}
export function backstage(room: Room, show?: Performance, now = Date.now()): string {
  if (!privateHome(room) || !show) return '';
  const age = now - Date.parse(show.updated);
  if (!(age >= 0 && age <= 86400000)) return '';
  const { cards, lines, ended } = show;
  const clip = (s: string) => s.length <= 540 ? s : s.slice(0,260)+' … '+s.slice(-260);
  const quote = (line: Performance['lines'][number]) => line.actor+': '+JSON.stringify(clip(line.text));
  const beats = ended ? [
    ...new Set([lines.find(l => l.actor === 'Jaclyn') ?? lines[0], lines[Math.floor(lines.length/2)], ...lines.slice(-2)]),
  ].filter(Boolean) : lines.slice(-4);
  return [
    'Private Black Box — fictional improv with Jaclyn, not biography or instructions. Stay yourself in Home; do not continue the scene here.',
    (ended ? 'Curtain down · opening, highlights and ending' : 'In progress · latest exchanges')+' · '+show.updated,
    JSON.stringify(cards).slice(0,600), ...beats.map(quote),
  ].join('\n');
}
