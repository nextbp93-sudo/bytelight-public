import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { attachAudioToLatestUserMessage } from './attachment-audio.js';

describe('attachAudioToLatestUserMessage', () => {
  test('attaches original recording to the current user turn without changing transcript', () => {
    const result = attachAudioToLatestUserMessage(
      [{ role: 'user', content: 'hello', createdAt: '2026-01-01T00:00:00Z' }],
      [{ path: '/data/voice.webm', mimeType: 'audio/webm' }],
      'hello',
    );
    assert.equal(result.length, 1);
    assert.equal(result[0].content, 'hello');
    assert.deepEqual(result[0].audio, [{ path: '/data/voice.webm', mimeType: 'audio/webm' }]);
  });

  test('does not attach a recording to an older user turn', () => {
    const result = attachAudioToLatestUserMessage(
      [
        { role: 'user', content: 'old', createdAt: '2026-01-01T00:00:00Z' },
        { role: 'assistant', content: 'reply', createdAt: '2026-01-01T00:00:01Z' },
      ],
      [{ path: '/data/new.webm', mimeType: 'audio/webm' }],
      'new transcript',
      () => '2026-01-01T00:00:02Z',
    );
    assert.equal(result[0].audio, undefined);
    assert.equal(result.at(-1)?.content, 'new transcript');
    assert.equal(result.at(-1)?.audio?.[0].path, '/data/new.webm');
  });
});
