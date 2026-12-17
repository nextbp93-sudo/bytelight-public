// One small, synchronous transaction per visit. Never return raw config or wishes.
export const gardenKey = 'phone.conservatory.v1';
export const flowers = ['Rose', 'Wisteria', 'Lily', 'Sunflower', 'Dahlia', 'Forget-me-not'];
const jars = ['Mushroom cottage', 'Wisteria wood', 'Crystal falls'];
const globes = ['First snow', 'Pip’s perfect crime', 'The glasshouse'];
const fish = ['Marmalade', 'Pearl', 'Eclipse', 'Buttercup'];
type Note = {id: string; text: string; sender: string | null; timestamp: string};
type Command = {action?: unknown; companion?: unknown; item?: unknown; text?: unknown};
type Visit = {who: string; when: string; line: string; globe?: number};
type Book = {
  names?: string[]; water?: number[]; heists?: number; bugs?: number; finds?: number;
  foundFalls?: boolean; cultivated?: boolean; pressed?: string[]; crumbs?: number; visits?: Visit[];
};
export class GardenError extends Error {}
function count(n: unknown) { return typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0; }
export function visit(raw: string | null, notes: Note[], cmd: Command, who: string | null, now: number) {
  const b: Book = raw === null ? {} : JSON.parse(raw);
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error('Invalid garden data');
  const {action, item} = cmd;
  const names = fish.map((n,i) => typeof b.names?.[i] === 'string' ? b.names[i].slice(0,22) || n : n);
  const entries = notes.filter(n => /^\[(bench|garden( +[a-z-]+)?)\]/i.test(n.text.trim()));
  const planted = entries.filter(n => /^\[garden/i.test(n.text.trim()));
  const pressed = Array.isArray(b.pressed) ? b.pressed : [];
  const unlocked = [true, !!(planted.length || pressed.length || b.cultivated), !!(b.foundFalls || b.bugs)];
  const snow = [true, !!b.heists, !!b.finds];
  const water = jars.map((_,i) => count(b.water?.[i]));
  const bugs = count(b.bugs);
  const visits = Array.isArray(b.visits) ? b.visits : [];
  if (action === 'view') {
    return {result: {names, feeds: count(b.crumbs), fireflies: bugs, capacity: 6, pip: count(b.heists),
      terrariums: jars.map((name,i) => ({item:i+1,name,open:unlocked[i],mists:water[i]})),
      globes: globes.map((name,i) => ({item:i+1,name,open:snow[i]})),
      garden: entries.slice(0,24).map(({id,sender,text,timestamp}) => ({id,sender,text,timestamp,pressed:pressed.includes(id)})),
      visits: visits.slice(0,8).map(({who,when,line}) => ({who,when,line}))}};
  }
  if (!who) throw new GardenError('Use your own companion slug.');
  const when = new Date(now).toISOString();
  if (action === 'plant' || action === 'bench') {
    const flower = flowers.find(k => typeof item === 'string' && k.toLowerCase() === item.toLowerCase());
    if (action === 'plant' && !flower) throw new GardenError('Choose ' + flowers.join(', '));
    const words = typeof cmd.text === 'string' ? cmd.text.trim() : '';
    if ((action === 'bench' && !words) || words.length > 600) throw new GardenError('Use up to 600 characters.');
    const tag = action === 'plant' ? '[Garden ' + flower + ']' : '[Bench]';
    const note = {id:String(now),timestamp:when,sender:who,text:(tag + ' ' + words).trim(),color:action === 'bench' ? '#e9d5c6' : '#e4c1cb'};
    return {note,result:{id:note.id,sender:who,tag}};
  }
  let line: string;
  let globe: number | undefined;
  switch(action) {
    case 'feed': {
      const n = count(b.crumbs);
      b.crumbs = n + 1;
      line = 'fed ' + names[n % 4] + '.';
      if (!b.finds && b.crumbs >= 3) { b.finds = 1; line += ' The koi left a glasshouse globe.'; }
      break;
    }
    case 'catch':
      if (bugs >= 6) throw new GardenError('The firefly jar is full.');
      b.bugs = bugs + 1;
      b.foundFalls = true;
      line = 'caught a firefly for the jar.';
      break;
    case 'pip':
      b.heists = Math.min(99999, count(b.heists) + 1);
      line = ['helped Pip bury a teaspoon.', 'found a missing glove behind Pip’s ears.', 'caught Pip charging the koi rent.'][(b.heists-1)%3];
      break;
    case 'mist':
    case 'shake': {
      if (!['1','2','3'].includes(String(item)) || !['string','number'].includes(typeof item)) throw new GardenError('Pick 1, 2 or 3.');
      const i = Number(item)-1;
      if (!(action === 'mist' ? unlocked : snow)[i]) throw new GardenError('That keepsake is still locked.');
      if (action === 'mist') {
        water[i] = Math.min(10000,water[i]+1);
        b.water = water;
        if (i===1) b.cultivated = true;
        line = 'misted ' + jars[i] + '.';
      } else {
        globe = i+3;
        line = 'shook the snow globe “' + globes[i] + '”.';
      }
      break;
    }
    case 'press':
      if (typeof item !== 'string' || !planted.some(n => n.id === item) || pressed.includes(item))
        throw new GardenError('Choose an unpressed garden flower by id.');
      b.pressed = [...pressed,item];
      line = 'pressed a flower into the journal.';
      break;
    default: throw new GardenError('Use view, feed, catch, mist, pip, shake, plant, press or bench.');
  }
  const entry = {who,when,line,globe};
  b.visits = [entry,...visits.slice(0,11)];
  return {value:JSON.stringify(b),result:entry};
}
