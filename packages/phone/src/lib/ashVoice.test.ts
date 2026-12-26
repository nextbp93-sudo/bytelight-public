import test from 'node:test';
import assert from 'node:assert/strict';
import { AshVoice } from './ashVoice';

const tick = () => new Promise((r) => setTimeout(r, 5));
function setup(saved?: string) {
  const memory = new Map<string, string>(saved ? [['bytelight.elsewhere.voice.v1', saved]] : []);
  const played: string[] = [], asked: string[] = [];
  let made = 0;
  const clip: any = { src: '', play: async () => void played.push(clip.src), pause() {}, onended: null, onerror: null };
  const v = new AshVoice(
    { getItem: (k) => memory.get(k) ?? null, setItem: (k, x) => void memory.set(k, x) },
    () => (made++, clip),
    async (id, line) => (asked.push(id + line), id === 'bad' ? Promise.reject(Error('x')) : '/' + id + line),
  );
  return { v, clip, played, asked, memory, made: () => made };
}
test('Silent until she turns it on, and it remembers', async () => {
  const { v, asked, memory } = setup();
  v.unlock();
  v.speak('a');
  await tick();
  assert.deepEqual(asked, []);
  assert.equal(v.toggle(), true);
  assert.equal(memory.get('bytelight.elsewhere.voice.v1'), 'on');
  v.hush();
  assert.equal(setup('on').v.on, true);
});
test('Lines play in order on one unlocked element, and a failure is skipped', async () => {
  const { v, clip, played, made } = setup('on');
  v.unlock();
  v.unlock();
  v.speak('bad');
  v.speak('a');
  v.speak('a', 1);
  await tick();
  assert.deepEqual(played.slice(1), ['/a0']);
  clip.onended();
  await tick();
  assert.deepEqual(played.slice(1), ['/a0', '/a1']);
  assert.equal(made(), 1);
  v.hush();
});
test('A line the phone refused plays on her next tap', async () => {
  const { v, clip, played } = setup('on');
  v.unlock();
  const play = clip.play;
  clip.play = async () => { throw Error('NotAllowed'); };
  v.speak('a');
  await tick();
  assert.deepEqual(played.slice(1), []);
  clip.play = play;
  v.unlock();
  assert.deepEqual(played.slice(1), ['/a0']);
});
test('Turning it on repeats his last line, even one she only read', async () => {
  const { v, played } = setup();
  v.speak('a', 2);
  v.toggle();
  await tick();
  assert.deepEqual(played.slice(1), ['/a2']);
  v.hush();
});
test('Hush drops everything waiting, then he can speak again', async () => {
  const { v, clip, played } = setup('on');
  v.unlock();
  v.speak('a');
  v.speak('b');
  await tick();
  v.hush();
  clip.onended();
  await tick();
  assert.deepEqual(played.slice(1), ['/a0']);
  v.speak('c');
  await tick();
  assert.deepEqual(played.slice(1), ['/a0', '/c0']);
  v.hush();
});
