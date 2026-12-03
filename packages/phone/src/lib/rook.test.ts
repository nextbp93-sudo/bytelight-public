import assert from 'node:assert/strict';
import test from 'node:test';
import { rookDenUrl } from './rook';

test('Rook uses the current Bytelight host on his dedicated HTTPS port', () => {
  assert.equal(
    rookDenUrl('https://bytelight-cloud.tail9bebae.ts.net/messages?thread=home#latest'),
    'https://bytelight-cloud.tail9bebae.ts.net:8443/',
  );
});

test('local houses keep their own hostname too', () => {
  assert.equal(rookDenUrl('http://localhost:5173/'), 'http://localhost:8443/');
});
