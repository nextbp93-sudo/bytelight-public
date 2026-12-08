/**
 * Wake failover — a scheduled wake should never die on one engine's empty
 * quota while another engine has room.
 *
 * Jaclyn, 2026-12-08: "GPT, then Claude, then Neon." Wakes walk this chain
 * in order, skipping any engine we have already seen tapped out (until the
 * reset time its own error message named), and on a fresh quota wall the
 * wake quietly retries on the next engine instead of posting a ⚠ corpse in
 * the room. If every engine in the chain is spent, the wake falls back to
 * the configured autonomous model so the real error still surfaces.
 *
 * The exhaustion memory is in-process on purpose: a restart forgets it and
 * simply re-probes, which costs at most one silent failed attempt.
 */
import type { ProviderId } from '@bytelight/shared';

export interface WakeEngine {
  provider: ProviderId;
  model: string;
  effort: 'low' | 'medium' | 'high';
}

export const WAKE_FAILOVER_CHAIN: readonly WakeEngine[] = [
  { provider: 'codex-cli', model: 'gpt-5.6-sol', effort: 'high' },
  { provider: 'claude-cli', model: 'claude-opus-5-5', effort: 'high' },
  { provider: 'antigravity', model: 'gemini-4-neon-medium', effort: 'medium' },
];

const QUOTA_PATTERN = /individual quota reached|resource_?exhausted|usage limit|hit your usage limit|quota|rate limit|too many requests|\b429\b|purchase more credits/i;

/** Default cool-off when a quota error names no reset time. */
const DEFAULT_COOLOFF_MS = 60 * 60 * 1000;

const exhaustedUntil = new Map<string, number>();

export function isQuotaError(message: string | undefined | null): boolean {
  return !!message && QUOTA_PATTERN.test(message);
}

/** Parse "Resets in 103h41m13s" / "resets in 2h" / "in 45m" into ms. */
export function parseResetMs(message: string): number | null {
  const m = /resets?\s+in\s+((?:\d+\s*[dhms]\s*)+)/i.exec(message);
  if (!m) return null;
  let ms = 0;
  for (const part of m[1].matchAll(/(\d+)\s*([dhms])/gi)) {
    const n = Number(part[1]);
    const unit = part[2].toLowerCase();
    ms += n * (unit === 'd' ? 86_400_000 : unit === 'h' ? 3_600_000 : unit === 'm' ? 60_000 : 1000);
  }
  return ms > 0 ? ms : null;
}

export function markProviderExhausted(provider: string, message: string, now = Date.now()): number {
  const until = now + (parseResetMs(message) ?? DEFAULT_COOLOFF_MS);
  exhaustedUntil.set(provider, until);
  console.warn(`[WakeFailover] ${provider} quota spent until ${new Date(until).toISOString()}`);
  return until;
}

export function isProviderExhausted(provider: string, now = Date.now()): boolean {
  const until = exhaustedUntil.get(provider);
  if (until === undefined) return false;
  if (now >= until) {
    exhaustedUntil.delete(provider);
    return false;
  }
  return true;
}

/** Engines still worth trying, in chain order. */
export function availableWakeEngines(now = Date.now()): WakeEngine[] {
  return WAKE_FAILOVER_CHAIN.filter((e) => !isProviderExhausted(e.provider, now));
}

/** Test seam. */
export function resetWakeFailoverState(): void {
  exhaustedUntil.clear();
}
