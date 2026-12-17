export const kinds = ['Rose', 'Wisteria', 'Lily', 'Sunflower', 'Dahlia', 'Forget-me-not'];
export const meanings = ['Devotion', 'A long wait rewarded', 'Peace', 'Delight', 'Courage', 'Remember me'];
export const nicknames = ['Marmalade', 'Pearl', 'Eclipse', 'Buttercup'];
export const labels = [
  'Mushroom cottage',
  'Wisteria wood',
  'Crystal falls',
  'First snow',
  'Pip’s perfect crime',
  'The glasshouse',
];
export const lights = [
  'I’d know that laugh on the other side of the glass.',
  'If you need me, I’m the warm spot on the bench.',
  'You can put the day down here. I’ll keep an eye on it.',
  'A fox just sold me the moon. I think we already owned it.',
  'One day I want us to find a flower we forgot we planted.',
  'The light over the door is for you, Jaclyn.',
];
export const crimes = [
  'Pip has buried a teaspoon. He expects a cutlery tree by Thursday.',
  'One missing glove. Two suspiciously warm ears.',
  'Pip has been charging the koi rent in breadcrumbs.',
  'The pot marked “basil” contains exactly one strawberry hat.',
  'Larry the Ficus has requested a witness protection program.',
];
export type Note = { id: string; text: string; timestamp: string; sender?: string | null };
export type Moment = { id: string; body: string; when: string; author: string; flower: number };
export function moments(notes: Note[]): Moment[] {
  return notes
    .flatMap((n) => {
      if (typeof n?.text !== 'string' || typeof n.id !== 'string') return [];
      const m = n.text.trim().match(/^\[(bench|garden)(?: +([a-z-]+))?\]\s*([\s\S]*)$/i);
      if (!m) return [];
      const flower =
        m[1].toLowerCase() === 'bench'
          ? -1
          : Math.max(
              0,
              kinds.findIndex((k) => k.toLowerCase() === m[2]?.toLowerCase()),
            );
      return [{ id: n.id, body: m[3], when: n.timestamp, author: n.sender || 'Jaclyn', flower }];
    })
    .sort((a, b) => Date.parse(b.when) - Date.parse(a.when));
}
export function message(kind: number, body: string) {
  return (kind < 0 ? '[Bench]' : '[Garden ' + kinds[kind] + ']') + ' ' + body.trim();
}
export const setting = 'phone.conservatory.v1';
type Visit = { who: string; when: string; line: string; globe?: number };
export type Book = {
  crumbs: number;
  visits: Visit[];
  names: string[];
  pressed: string[];
  finds: number;
  bugs: number;
  heists: number;
  water: number[];
  foundFalls: boolean;
  cultivated: boolean;
  wishes: string[];
};
const bounded = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isSafeInteger(v) ? Math.max(0, Math.min(v, max)) : 0;
export function readBook(value?: string): Book {
  const b = value ? JSON.parse(value) : {};
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('Unreadable conservatory');
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);
  return {
    names: nicknames.map((name, i) =>
      typeof b.names?.[i] === 'string' ? b.names[i].trim().slice(0, 22) || name : name,
    ),
    crumbs: bounded(b.crumbs, Number.MAX_SAFE_INTEGER),
    visits: Array.isArray(b.visits)
      ? b.visits.filter((v: Visit) => typeof v?.who === 'string' && typeof v.line === 'string' &&
          typeof v.when === 'string' && Number.isFinite(Date.parse(v.when))).slice(0,12)
      : [],
    pressed: list(b.pressed),
    finds: bounded(b.finds, 99),
    bugs: bounded(b.bugs, lights.length),
    heists: bounded(b.heists, 99999),
    water: [0, 1, 2].map((i) => bounded(b.water?.[i], 10000)),
    foundFalls: b.foundFalls === true || b.bugs > 0,
    cultivated: b.cultivated === true,
    wishes: list(b.wishes).slice(0, 20),
  };
}
export function collection(book: Book, flowers: number) {
  return [
    true,
    flowers > 0 || book.pressed.length > 0 || book.cultivated,
    book.bugs > 0 || book.foundFalls,
    true,
    book.heists > 0,
    book.finds > 0,
  ];
}
export function sky(d: Date) {
  const hour = d.getHours() + d.getMinutes() / 60;
  const season = ['Winter', 'Spring', 'Summer', 'Autumn'][Math.floor(((d.getMonth() + 1) % 12) / 3)];
  const dawn = season === 'Summer' ? 5.5 : season === 'Winter' ? 7 : 6.5;
  const sunset = season === 'Summer' ? 20 : season === 'Winter' ? 17 : 18.5;
  const day = Math.max(0, Math.min(1, hour - dawn + 0.5, sunset - hour + 0.5));
  return {
    day,
    season,
    dark: day < 0.5,
    period: day === 0 ? 'Night' : day < 1 ? (hour < 12 ? 'Dawn' : 'Dusk') : hour < 12 ? 'Morning' : 'Afternoon',
  };
}
export function dateLabel(s: string) {
  return Number.isFinite(Date.parse(s))
    ? new Date(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
}
