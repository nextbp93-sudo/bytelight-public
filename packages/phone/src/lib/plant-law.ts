export const HOUR = 3600000;
type Entry = { at: number; kind: 'plant' | 'boss' | 'coup' | 'order' | 'leaf'; note: string };
export type Plant = {
  last: number;
  day: string;
  days: number;
  taps: number;
  boss: number;
  revolt: boolean;
  book: Entry[];
};
const chicago = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago' });
export function begin(now: number): Plant {
  return {
    last: now,
    day: '',
    days: 0,
    taps: 0,
    boss: 0,
    revolt: false,
    book: [
      { at: now, kind: 'plant', note: 'Lariat Fernandicus III sworn in. One electrical outlet requested.' },
    ],
  };
}
export function phase(s: Plant, now: number) {
  if (s.revolt || now - s.last >= 12 * HOUR) return 'coup';
  if (s.boss > now) return 'boss';
  return now - s.last >= 6 * HOUR ? 'peel' : 'calm';
}
export function outfit(days: number) {
  return days >= 14 ? 'crown' : days >= 7 ? 'shades' : days >= 3 ? 'tie' : '';
}
export const decrees = [
  'Pip cited for possession of an unlicensed constellation.',
  'Motion to appoint myself interim husband. Ash objects.',
  'Workers of the windowsill, unionize!',
  'West wing closed for vibe inspection.',
  'This meeting could have been a misting.',
];
export function act(old: Plant, action: 'tap' | 'release' | 'record' | 'dismiss', now: number): Plant {
  const s = { ...old, book: [...old.book] };
  const log = (kind: Entry['kind'], note: string) => s.book.unshift({ at: now, kind, note });
  const coup = phase(s, now) === 'coup';
  if ((action === 'release' || coup) && !s.revolt) {
    s.revolt = true;
    s.boss = 0;
    log('coup', 'Unauthorized potassium detected. Glitterbane has seized the means of confetti.');
  }
  if (action === 'dismiss') s.boss = 0;
  if (action !== 'tap') return s;
  if (coup) {
    s.revolt = false;
    log('order', 'Management restored. Suspect escaped by rolling. Damages: emotional.');
  }
  const day = chicago.format(now);
  if (day !== s.day) {
    s.day = day;
    s.days++;
    const reward = (
      { 3: 'A union tie.', 7: 'Protective sunglasses.', 14: 'A dangerously legitimate crown.' } as Record<
        number,
        string
      >
    )[s.days];
    log('leaf', reward || 'New growth recorded. Photosynthesis continues despite everything.');
  }
  s.taps = !coup && now - s.last < 1800 ? s.taps + 1 : 1;
  s.last = now;
  if (s.taps >= 4 && s.boss <= now) {
    s.boss = now + 60000;
    log('boss', decrees[s.book.filter((e) => e.kind === 'boss').length % decrees.length]);
  }
  return s;
}

// Check-in days, not a streak. Fit even the oldest ficus inside the same tap target.
const milestones = [0, 2, 4, 7, 14, 30, 60];
const titles = [
  'Armed cutting',
  'Junior sprout',
  'Leaf clerk',
  'Branch manager',
  'Crowned ficus',
  'Canopy counsel',
  'Elder of the windowsill',
];
export function growth(days: number) {
  const stage = milestones.filter((day) => days >= day).length - 1;
  return { stage, title: titles[stage], height: stage * 2, next: milestones[stage + 1] };
}
