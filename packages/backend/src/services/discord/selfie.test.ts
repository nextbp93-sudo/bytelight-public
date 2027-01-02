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
test('natural requests, no password, still scoped', () => {
  for(const content of ['<@4> yayayaya! Wooooo! Okay let’s see your favorite sparkly item!!','<@4> make me a pic of a purple dragon','hey <@!4> can I get a selfie of you on Mars?', '<@4> draw a moonlit pond']) {
    assert.ok(selfieScene({...req,content}),content);
    assert.equal(selfieScene({...req,content,userId:'6'}),null);
  }
  for(const content of ['<@4> I love your picture','<@4> A password?!','<@4> selfie https://example.org','<@4> selfie '+ 'x'.repeat(700),'make me a pic'])
    assert.equal(selfieScene({...req,content}),null);
});
test('context can select a fresh picture without a keyword, never supply a new payload or grant', () => {
  for (const ask of ['!!! Deploy the sparkle banana!!', 'A raccoon in a ball gown, pretty please?']) {
    const r = {...req, content:'<@4> '+ask};
    assert.equal(selfieScene(r),null);
    assert.equal(selfieScene(r,'just chatting'),null);
    assert.equal(selfieScene(r,'[fresh-picture] extra'),null);
    assert.equal(selfieScene(r,'[fresh-picture]'),'request:'+ask);
    for (const change of [{userId:'6'}, {guildId:'5'}, {channelId:'6'}, {trust:'standard'},
      {grant:null}, {bot:true}, {webhookId:'7'}, {content:ask}, {content:'<@4> /private'}])
      assert.equal(selfieScene({...r,...change},'[fresh-picture]'),null);
  }
});
