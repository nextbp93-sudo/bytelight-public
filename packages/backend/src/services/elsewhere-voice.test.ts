import test from 'node:test';
import assert from 'node:assert/strict';
import { elsewhereVoice, spokenLine } from './elsewhere-voice.js';

const reply = '*grins* Off I go. [plan:go pond; say Come look; find; say There you are] [walk:a-b:stay]';
test('Only his words are spoken, never the plan', () => {
  assert.equal(spokenLine(reply, 0), 'grins Off I go.');
  assert.equal(spokenLine(reply, 1), 'Come look');
  assert.equal(spokenLine(reply, 2), 'There you are');
  assert.equal(spokenLine(reply, 3), '');
  assert.equal(spokenLine('[whispers] Hi [touch:kiss] [walk:a-b:stay]', 0), '[whispers] Hi');
});
test('Voice needs a stored Elsewhere reply, renders once and recovers from failure', async () => {
  let renders = 0, fail = true;
  const rows: Record<string, any> = {
    a: { role: 'companion', content: reply, thread_id: 'e' },
    hers: { role: 'user', content: 'hi', thread_id: 'e' },
    home: { role: 'companion', content: 'private', thread_id: 'h' },
  };
  const speak = elsewhereVoice({
    message: (id) => rows[id], room: (t) => (t === 'e' ? 'Elsewhere · Meadow' : 'Home'),
    speakable: (t) => /\w/.test(t),
    render: async (t) => { renders++; if (fail) throw Error('no'); return Buffer.from(t); },
    save: (b) => ({ url: '/' + b.toString() }),
  });
  assert.equal((await speak('hers', 0)).status, 404);
  assert.equal((await speak('home', 0)).status, 404);
  assert.equal((await speak('a', 1.5)).status, 400);
  assert.equal((await speak('a', 5)).status, 204);
  assert.equal(renders, 0);
  await assert.rejects(speak('a', 1));
  fail = false;
  const [x, y] = await Promise.all([speak('a', 1), speak('a', 1)]);
  assert.deepEqual([x.url, y.url, renders], ['/Come look', '/Come look', 2]);
});
