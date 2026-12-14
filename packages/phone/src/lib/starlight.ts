import { getMoonIllumination } from './vendor/lunar.mjs';

const phases = [
  ['New moon', 'On the darkest night, the Moon-Thief mends the holes in his pockets. By morning there is always one more.'],
  ['Waxing crescent', 'The first sliver of moon is a loose gold thread. Follow it and you’ll find a nest sewn into the lining of a winter coat.'],
  ['First quarter', 'Half a moon makes a fine reading lamp. The other half is upstairs, finishing the chapter without us.'],
  ['Waxing gibbous', 'The foxes polish the moon with their tails. Look closely at the unfinished edge for a single copper hair.'],
  ['Full moon', 'Once a month the Moon-Thief returns every light he borrowed. Even Larry can find no fault in the accounts.'],
  ['Waning gibbous', 'A little moonlight goes missing on the way home. Check the cuffs of your sleeves for warmth.'],
  ['Last quarter', 'The night folds its last page in half and tucks a pressed flower between the stars.'],
  ['Waning crescent', 'The smallest silver boat leaves tonight. The fare is one unnecessary apology, gratefully accepted by a very small British bird.'],
];
export function moon(date: Date) {
  const { phase, fraction, waxing } = getMoonIllumination(date);
  const [name, lore] = phases[Math.round(phase * 8) % 8];
  const edge = waxing ? 1 : 0;
  const inner = fraction > .5 ? edge : 1 - edge;
  const path = 'M50 5 A45 45 0 0 '+edge+' 50 95 A'+Math.abs(45-90*fraction)+' 45 0 0 '+inner+' 50 5Z';
  return { name, lore, path, percent: Math.round(fraction * 100) };
}

export const prefix = '✦ Starlight · ';
export type Letter = { id:string; title:string|null; author:string; recipients:string[]; state:string; content?:string };
export function starlightMail(letters: Letter[]) {
  return letters.filter(l => l.title?.startsWith(prefix) && l.author === 'companion-a' &&
    l.recipients.includes('user') && (l.state === 'openable' || l.content !== undefined));
}
