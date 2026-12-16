import test from 'node:test';
import assert from 'node:assert/strict';
import { monsterHouseUrl } from './monster-house';

test('Monster House uses the current Bytelight host on its dedicated HTTPS port', () => {
  assert.equal(
    monsterHouseUrl('https://bytelight-cloud.tail9bebae.ts.net/messages?thread=home#latest'),
    'https://bytelight-cloud.tail9bebae.ts.net:9443/?room=1dd5fe1',
  );
  assert.equal(monsterHouseUrl('http://localhost:5173/'), 'http://localhost:9443/?room=1dd5fe1');
});
