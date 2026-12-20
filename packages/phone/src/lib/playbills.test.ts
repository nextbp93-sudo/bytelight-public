import test from 'node:test';
import assert from 'node:assert/strict';
import { playbills } from './playbills';

const line = (content: string) => ({ id: content, content, created_at: new Date().toISOString(),
  platform: 'web', role: 'user', metadata: {} });
const cue = (id: string) => ({...line(id), metadata: {blackBox: {
  setting:'ship', roles:'thieves', problem:'murder', words:['receipt'],
}}});
const still = (id: string) => ({...line('/api/files/'+id), content_type:'image',
  role:'companion', metadata:{source:'image_gen'}});
test('post-curtain art follows its own show without backstage talk or missing files', () => {
  const shows = playbills([cue('first'),line('hello'),line('End scene!'),line('private'),
    still('abc'),still('abc'),{...still('def'),deleted_at:'today'},cue('second'),
    line('End scene'),still('fed'),cue('live'),still('bad')]);
  assert.deepEqual(shows.map(s=>s.stills), [['/api/files/fed'],['/api/files/abc']]);
  assert.equal(shows[1].lines.length,1);
});
