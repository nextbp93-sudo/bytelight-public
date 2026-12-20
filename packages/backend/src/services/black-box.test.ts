import test from 'node:test';
import assert from 'node:assert/strict';
import { performances, backstage } from '@bytelight/shared';

const now = Date.now();
const line = (content: string, role = 'user') => ({
  id: content, content, role, created_at: new Date(now).toISOString(), platform: 'web', metadata: {},
});
const cue = { ...line('🎭 THE BLACK BOX · NO REHEARSAL'), metadata: { blackBox: {
  setting: 'a diner', roles: 'two cooks', problem: 'fire', words: ['one','two','three'], spice: true,
}}};
const home = {threadName:'Home',threadType:'named',platform:'web'};
const lines = [cue, line('banana'), line('End scene.', 'companion'), line('the twist','companion')];
test('only private Home gets fictional cards and recent exchanges', () => {
  const scene = performances(lines)[0];
  assert.ok(!scene.ended);
  assert.equal(scene.cards.spice, true);
  const text = backstage(home,scene,now);
  assert.match(text,/fictional.*a diner.*banana.*the twist/s);
  for (const change of [{threadName:'Other'},{platform:'telegram'},{platform:'discord'},{audience:{kind:'guest'}},{isAutonomous:true}]) {
    assert.equal(backstage({...home,...change},scene,now),'');
  }
  assert.equal(backstage(home,scene,now+86400001),'');
});
test('archive stops at the player cue and keeps dialogue separate across draws', () => {
  const scenes = performances([...lines,line('Never say end scene here'),line('Final bow!\n*END SCENE!*'),line('private chatter'),cue,line('next')]);
  assert.equal(scenes.length,2);
  assert.ok(scenes[0].ended);
  assert.match(backstage(home,scenes[0],now),/banana.*Final bow!/s);
  assert.doesNotMatch(JSON.stringify(scenes[0]),/private chatter|next/);
  assert.equal(scenes[1].lines.length,1);
  assert.equal(performances([line('no cards')]).length,0);
});
