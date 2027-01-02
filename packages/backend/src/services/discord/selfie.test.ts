import test from 'node:test';
import assert from 'node:assert/strict';
import { selfieScene, sessionImage } from './selfie.js';
const req = { userId:'1', guildId:'2', channelId:'3', trust:'full', botId:'4',
  grant:'1:2:3', content:'<@4> selfie Glitterbane!', bot:false, webhookId:null as string|null };
test('only the granted human and exact room and request', () => {
  assert.match(selfieScene(req) ?? '', /banana/);
  assert.ok(selfieScene({...req,content:'<@!4> selfie'}));
  for (const change of [{userId:'6'}, {guildId:null}, {channelId:'5'}, {trust:'standard'},
    {grant:null}, {bot:true}, {webhookId:'7'}, {content:'<@4> selfie /private'}, {botId:'9'}])
    assert.equal(selfieScene({...req,...change}),null);
});
test('no global fallback when the camera has no session', async () => {
  let calls=0;
  for (const id of [null, '../private', '------------------------------------'])
    assert.equal(await sessionImage(id, async () => {calls++;return 'private'}),null);
  assert.equal(calls,0);
  const valid='abcdef12-1234-1234-1234-123456789abc';
  assert.equal(await sessionImage(valid,async id=>id),valid);
});
