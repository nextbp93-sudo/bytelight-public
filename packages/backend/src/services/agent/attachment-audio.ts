// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import type { NormalizedAudio, NormalizedMessage } from '../runtimes/types.js';

/** Attach turn-local recordings to exactly the current user entry. */
export function attachAudioToLatestUserMessage(
  messages: readonly NormalizedMessage[],
  audio: readonly NormalizedAudio[],
  fallbackContent: string,
  now: () => string = () => new Date().toISOString(),
): NormalizedMessage[] {
  const result = messages.map((message) => ({ ...message }));
  const latest = result[result.length - 1];
  if (latest?.role === 'user' && latest.content === fallbackContent) {
    result[result.length - 1] = audio.length > 0 ? { ...latest, audio: [...audio] } : latest;
    return result;
  }
  result.push({
    role: 'user',
    content: fallbackContent,
    createdAt: now(),
    ...(audio.length > 0 ? { audio: [...audio] } : {}),
  });
  return result;
}
