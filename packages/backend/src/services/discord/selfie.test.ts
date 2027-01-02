import test from 'node:test';
import assert from 'node:assert/strict';
import { publicScene, cameraRequest, sessionImage } from './selfie.js';
const req = { userId:'1', guildId:'2', channelId:'3', trust:'full', botId:'4',
  grant:'1:2:3', content:'<@4> selfie Glitterbane!', bot:false, webhookId:null as string|null };
test('only the granted human and exact room and request', () => {
  assert.match(cameraRequest(req) ?? '', /Glitterbane/);
  assert.ok(cameraRequest({...req,content:'<@!4> selfie'}));
  for (const change of [{userId:'6'}, {guildId:null}, {channelId:'5'}, {trust:'standard'},
    {grant:null}, {bot:true}, {webhookId:'7'}, {content:'<@4> selfie /private'}, {botId:'9'}])
    assert.equal(cameraRequest({...req,...change}),null);
});
test('no global fallback when the camera has no session', async () => {
  let calls=0;
  for (const id of [null, '../private', '------------------------------------'])
    assert.equal(await sessionImage(id, async () => {calls++;return 'private'}),null);
  assert.equal(calls,0);
  const valid='abcdef12-1234-1234-1234-123456789abc';
  assert.equal(await sessionImage(valid,async id=>id),valid);
});
test('all eligible messages require a separate, composed camera decision', () => {
  for (const ask of ['draw your favorite animal', '!!! Deploy the sparkle banana!!', 'I love your picture']) {
    const r = {...req, content:'<@4> '+ask};
    assert.equal(cameraRequest(r), ask);
    assert.equal(publicScene(ask), null);
    for (const change of [{userId:'6'}, {guildId:'5'}, {channelId:'6'}, {trust:'standard'},
      {grant:null}, {bot:true}, {webhookId:'7'}, {content:'nice weather'}, {content:'<@4> /private'},
      {content:'<@4> '+ 'x'.repeat(700)}])
      assert.equal(cameraRequest({...r,...change}),null);
  }
});
test('only a bounded public scene, not a bare decision or attachment', () => {
  const scene = 'A red fox wearing an amber brooch beside lamb shawarma.';
  assert.equal(publicScene('[fresh-picture] '+scene),'request:'+scene);
  for (const bad of ['', 'your favorite animal', 'fox\nprivate', 'https://example.org',
    '[discord-attach:id]', 'RESULT_PATH=x','x'.repeat(601), 'fox [fresh-picture]', '@everyone',
    'photo 1234567890', 'C:\\private'])
    assert.equal(publicScene('[fresh-picture] '+bad),null);
  assert.equal(publicScene('quote [fresh-picture] fox'),null);
});

test('natural untagged image asks work only for the scoped guest', () => {
  for (const content of ['lol ash please, can you make the picture?', 'Could you draw a sparkly fox?', 'Please make me a selfie']) {
    assert.equal(cameraRequest({...req, content}), content);
    assert.equal(cameraRequest({...req, content, userId:'8'}), null);
    assert.equal(cameraRequest({...req, content, channelId:'8'}), null);
  }
  for (const content of ['I love your picture', 'she asked if you can make a picture', '<@9> can you make a picture?'])
    assert.equal(cameraRequest({...req, content}), null);
});
