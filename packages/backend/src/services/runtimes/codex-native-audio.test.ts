import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { nativeAudioInputsForModel } from './codex-daemon.js';

const recording = [{ path: '/data/files/voice.webm', mimeType: 'audio/webm' }];

describe('Codex native audio input', () => {
  test('Astra receives the original recording as app-server localAudio', () => {
    assert.deepEqual(nativeAudioInputsForModel('gpt-6.3-astra', recording, () => true), [
      { type: 'localAudio', path: '/data/files/voice.webm' },
    ]);
  });

  test('non-Astra models receive no native block and keep transcript fallback', () => {
    assert.deepEqual(nativeAudioInputsForModel('gpt-6.2-sol', recording, () => true), []);
  });

  test('missing and non-audio files are refused', () => {
    assert.deepEqual(nativeAudioInputsForModel('gpt-6.3-astra', recording, () => false), []);
    assert.deepEqual(nativeAudioInputsForModel('gpt-6.3-astra', [
      { path: '/data/files/not-audio.txt', mimeType: 'text/plain' },
    ], () => true), []);
  });
});
