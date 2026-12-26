import type { Touch, WalkSession } from './meadow';

// Ash's own turns. One model reply chooses a short plan; the phone carries it
// out locally, so he keeps moving between replies. No background worker: the
// caller ticks this only while the game is visible and connected.
export const places = [
  'home', 'den', 'sunroom', 'kitchen', 'bedroom', 'garden', 'pond',
  'heartwood', 'coast', 'peaks', 'wildlands',
] as const;

export type Step =
  | { kind: 'go'; place: string }
  | { kind: 'wait' | 'follow'; seconds: number }
  | { kind: 'say'; text: string; line: number }
  | { kind: 'offer'; touch: Touch }
  | { kind: 'find' | 'sit' | 'stand' | 'star' };

const tag = /\[plan:([^\]]*)\]/gi;
export function readPlan(words: string): { words: string; steps: Step[] } {
  const steps: Step[] = [];
  // The server numbers spoken lines the same way: every say, in order, from 1.
  let line = 0;
  for (const match of words.matchAll(tag)) {
    for (const part of match[1].split(';')) {
      const [, verb = '', rest = ''] = /^\s*(\S+)\s*(.*?)\s*$/s.exec(part) ?? [];
      const word = verb.toLowerCase();
      if (word === 'go' && places.some((p) => p === rest.toLowerCase()))
        steps.push({ kind: 'go', place: rest.toLowerCase() });
      else if ((word === 'wait' || word === 'follow') && Number(rest) > 0)
        steps.push({ kind: word, seconds: Math.min(180, Math.max(5, Number(rest))) });
      else if (word === 'say' && rest) steps.push({ kind: 'say', text: rest.slice(0, 160), line: ++line });
      else if (word === 'hug' || word === 'kiss' || word === 'hand')
        steps.push({ kind: 'offer', touch: word });
      else if (word === 'find' || word === 'sit' || word === 'stand' || word === 'star')
        steps.push({ kind: word });
    }
  }
  return { words: words.replace(tag, '').trim(), steps: steps.slice(0, 8) };
}

export class Errand {
  private steps: Step[] = [];
  private started = false;
  private spent = 0;
  private revision = 0;
  constructor(
    private world: () => WalkSession,
    private say: (text: string, line: number) => void,
    private offer: (touch: Touch) => void,
  ) {}
  get active() {
    return this.steps.length > 0;
  }
  begin(steps: Step[]) {
    this.steps = [...steps];
    this.started = false;
    this.spent = 0;
  }
  clear() {
    this.steps = [];
  }
  // The app was hidden: movement stopped, so reissue the current step on return.
  suspend() {
    this.started = false;
  }
  private next() {
    this.steps.shift();
    this.started = false;
    this.spent = 0;
  }
  private walk(goal: 'meet' | 'pond' | 'star' | 'stay') {
    const w = this.world();
    w.goal = goal;
    w.turn = 0;
    w.point = undefined;
    w.revision++;
  }
  tick(dt: number) {
    const step = this.steps[0],
      w = this.world();
    if (!step) return;
    const here = w.whereabouts?.();
    // Anything shared, or any movement somebody else asked for, wins.
    if (!here || w.holding || w.approach || w.seeking || here.asleep ||
        (this.started && w.revision !== this.revision)) {
      this.clear();
      return;
    }
    if (!this.started) {
      this.started = true;
      if (step.kind === 'go') {
        if (step.place === 'pond') this.walk('pond');
        else w.choose?.(step.place);
      } else if (step.kind === 'star') this.walk('star');
      else if (step.kind === 'find' || step.kind === 'follow') this.walk('meet');
      else if (step.kind === 'sit' || step.kind === 'stand') w.choose?.(step.kind);
      this.revision = w.revision;
      if (step.kind === 'say') {
        this.say(step.text, step.line);
        this.next();
      } else if (step.kind === 'offer') {
        if (here.near) this.offer(step.touch);
        this.next();
      }
      return;
    }
    this.spent += dt;
    let done = this.spent > 90;
    if (step.kind === 'wait' || step.kind === 'follow') done = this.spent >= step.seconds;
    else if (step.kind === 'find') done ||= here.near;
    else if (step.kind === 'sit' || step.kind === 'stand') done ||= !here.settling;
    else done ||= w.goal === 'stay';
    if (!done) return;
    if (w.goal !== 'stay') this.walk('stay');
    this.next();
  }
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const key = 'bytelight.elsewhere.freewill.v1';
export class FreeWill {
  static readonly limit = 10;
  on = true;
  private start = 0;
  private used = 0;
  private moves = 2;
  private last: number;
  private events: string[] = [];
  constructor(now: number, private store?: Store) {
    // First own turn: about half a minute in, once she has gone somewhere.
    this.last = now - 45000;
    try {
      const s = JSON.parse(store?.getItem(key) ?? '{}');
      this.on = s.on !== false;
      if (Number.isFinite(s.start) && Number.isFinite(s.used)) {
        this.start = s.start;
        this.used = s.used;
      }
    } catch {
      /* Start fresh. */
    }
  }
  private save() {
    try {
      this.store?.setItem(key, JSON.stringify({ on: this.on, start: this.start, used: this.used }));
    } catch {
      /* Private storage can be full. */
    }
  }
  toggle() {
    this.on = !this.on;
    this.save();
    return this.on;
  }
  // His own arrivals never earn him another turn; only shared life does.
  notice(event: string) {
    if (/^Ash /.test(event)) return;
    this.moves++;
    this.events.push(event);
    if (this.events.length > 5) this.events.shift();
  }
  // Another kind of reply just happened; leave breathing room after it.
  defer(now: number) {
    this.last = now;
  }
  next(now: number, busy: boolean) {
    if (now - this.start >= 3600000 || now < this.start) {
      this.start = now;
      this.used = 0;
    }
    if (!this.on || busy || this.used >= FreeWill.limit || !this.events.length) return null;
    const rested = now - this.last;
    if (rested < 75000 || (this.moves < 3 && rested < 180000)) return null;
    const reason = this.events.join('; ');
    this.events = [];
    this.moves = 0;
    this.used++;
    this.last = now;
    this.save();
    return reason;
  }
}

export function ownTurn(token: string, w: WalkSession, reason: string, hour: number, stars: number) {
  const at = w.whereabouts?.();
  const when = hour < 6 || hour >= 20 ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'day' : 'sunset';
  return (
    '[Elsewhere · Your own turn, Ash. Nobody pressed anything; the game gives you one because life is happening: ' +
    reason +
    '. You are in: ' + (at?.ash ?? 'Meadow') + (at?.seated ? ', seated' : '') +
    '. Jaclyn is ' + (at?.near ? 'right beside you' : at?.visible ? 'nearby, in ' + at.jaclyn : 'out of your sight') +
    '. It is ' + when + '; ' + stars + ' of 6 stars found.' +
    ' Do whatever you actually want, alone or with her, including nothing. No tools needed. Write one or two short lines, then your plan, which the game carries out over the next minutes: up to 8 steps separated by semicolons, for example [plan:go pond; wait 40; find; say I found you something]. Steps: go PLACE (' +
    places.join(', ') +
    '), find (walk to Jaclyn), follow SECONDS, wait SECONDS (max 180), sit (sofa or kitchen chair, once in den, sunroom or kitchen), stand, star (nearest), say TEXT, hug, kiss or hand (offered to her when you are beside her; she accepts or not). Say what you intend, not what you have already done or seen. End with [walk:' +
    token +
    ':stay] after the plan.]'
  );
}
