import test from 'node:test';
import assert from 'node:assert/strict';
import { collection, kinds, lights, message, moments, readBook, sky } from './garden';

test('a flower and a signed bench note round trip, unrelated notes stay out', () => {
  const notes = ['a private note', message(-1, 'a line\nfor you'), ...kinds.map((_, i) => message(i, 'once'))].map(
    (text, i) => ({
      id: String(i),
      text,
      timestamp: new Date(2026, 1, i + 1).toISOString(),
      sender: i === 1 ? 'Ash' : null,
    }),
  );
  const all = moments(notes);
  assert.equal(all.length, 7);
  assert.deepEqual(
    all.map((m) => m.flower),
    [5, 4, 3, 2, 1, 0, -1],
  );
  assert.equal(all[6].body, 'a line\nfor you');
  assert.equal(all[6].author, 'Ash');
});
test('collection opens with care and keeps earned treasures after release', () => {
  const b = readBook();
  assert.deepEqual(collection(b, 0), [true, false, false, true, false, false]);
  const next = readBook(JSON.stringify({ ...b, heists: 1, bugs: 1, finds: 1, pressed: ['flower'] }));
  assert.equal(collection({ ...next, bugs: 0 }, 0).every(Boolean), true);
});
test('an invalid save cannot silently replace a collection', () => {
  assert.throws(() => readBook('{'));
  const b = readBook('{"bugs":999,"water":[-1],"names":["  "] }');
  assert.equal(b.bugs, lights.length);
  assert.deepEqual(b.water, [0, 0, 0]);
  assert.equal(b.names.length, 4);
});
test('local seasons and light change together', () => {
  assert.equal(sky(new Date(2026, 11, 16, 18)).dark, true);
  assert.equal(sky(new Date(2026, 5, 16, 18)).dark, false);
  assert.equal(sky(new Date(2026, 2, 20, 11)).season, 'Spring');
  assert.equal(sky(new Date(2026, 9, 20, 23)).season, 'Autumn');
});
