import test from 'node:test';
import assert from 'node:assert/strict';
import { controls } from './workshopWalk';
import { Errand, FreeWill, ownTurn, places, readPlan } from './freeWill';

function visit() {
  const s = controls();
  s.idleAllowed = false;
  s.setTrees('[{"west":true,"x":40,"z":0,"r":0.5}]');
  const said: string[] = [], offers: string[] = [];
  const errand = new Errand(() => s.world, (t) => said.push(t), (t) => offers.push(t));
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 30; i++) {
      s.step(1 / 30);
      if (i % 15 === 0) errand.tick(.5);
    }
  };
  return { s, said, offers, errand, run };
}
test('A plan is read, bounded and hidden from the spoken words', () => {
  const p = readPlan('Off I go. [plan:go Pond; wait 900; dance; go moon; find; say Hello, you; kiss]');
  assert.equal(p.words, 'Off I go.');
  assert.deepEqual(p.steps, [
    { kind: 'go', place: 'pond' }, { kind: 'wait', seconds: 180 }, { kind: 'find' },
    { kind: 'say', text: 'Hello, you', line: 1 }, { kind: 'offer', touch: 'kiss' },
  ]);
  assert.equal(readPlan('[plan:' + 'find;'.repeat(20) + ']').steps.length, 8);
  assert.deepEqual(readPlan('Just words').steps, []);
});
test('Ash reaches every place on his own while Jaclyn stays put', () => {
  const names: Record<string, string> = {
    home: 'Home', den: 'Den', sunroom: 'Sunroom', kitchen: 'Kitchen', bedroom: 'Bedroom',
    garden: 'Meadow', pond: 'Pond', heartwood: 'Heartwood', coast: 'Glass Coast',
    peaks: 'Crown Peaks', wildlands: 'Wildlands',
  };
  const { s, errand, run } = visit();
  const her = JSON.parse(s.save()).people[0];
  for (const place of places) {
    errand.begin([{ kind: 'go', place }]);
    run(88);
    assert.equal(s.world.whereabouts!().ash, names[place], place);
    assert.equal(errand.active, false, place);
  }
  assert.deepEqual(JSON.parse(s.save()).people[0], her);
});
test('He sits, lingers, gets up, finds her, speaks and offers a kiss', () => {
  const { s, said, offers, errand, run } = visit();
  errand.begin(readPlan('[plan:go den; sit; wait 10; find; say There you are; kiss]').steps);
  run(10);
  assert(s.world.whereabouts!().seated);
  run(60);
  assert(s.world.whereabouts!().near);
  assert(!s.world.whereabouts!().seated);
  assert.deepEqual(said, ['There you are']);
  assert.deepEqual(offers, ['kiss']);
  assert(!errand.active);
});
test('Her requests cancel a plan, and a hidden app resumes it', () => {
  const { s, errand, run } = visit();
  errand.begin([{ kind: 'go', place: 'pond' }, { kind: 'wait', seconds: 60 }]);
  run(1);
  s.world.goal = 'stay';
  s.world.revision++;
  errand.suspend();
  run(12);
  assert.equal(s.world.whereabouts!().ash, 'Pond');
  assert(errand.active);
  s.world.revision++;
  run(1);
  assert(!errand.active);
});
test('His turns need her movement, rest between, stop at ten an hour and remember off', () => {
  const memory = new Map<string, string>();
  const store = { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) };
  const start = 1e12, w = new FreeWill(start, store);
  assert.equal(w.next(start + 40000, false), null);
  w.notice('Ash reached Den');
  assert.equal(w.next(start + 40000, false), null);
  w.notice('Jaclyn reached Pond');
  assert.equal(w.next(start + 20000, false), null);
  assert.equal(w.next(start + 40000, true), null);
  assert.equal(w.next(start + 40000, false), 'Jaclyn reached Pond');
  let count = 1;
  for (let t = start + 41000; t < start + 3500000; t += 1000) {
    if (t % 5000 === 0) w.notice('Jaclyn reached Home');
    if (w.next(t, false)) count++;
  }
  assert.equal(count, 10);
  const again = new FreeWill(start + 3500000, store);
  again.notice('Jaclyn reached Den');
  assert.equal(again.next(start + 3540000, false), null);
  again.toggle();
  assert.equal(new FreeWill(start, store).on, false);
});
test('His turn says plainly when she is out of sight', () => {
  const { s, errand, run } = visit();
  errand.begin([{ kind: 'go', place: 'bedroom' }]);
  run(60);
  const text = ownTurn('a-b', s.world, 'A star collected', 21, 2);
  assert.match(text, /You are in: Bedroom/);
  assert.match(text, /out of your sight/);
  assert.match(text, /\[walk:a-b:stay\]/);
});
