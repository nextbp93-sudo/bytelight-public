/**
 * Wake failover — a scheduled wake should never die on one engine's empty
 * quota or a retired model while another engine can run.
 *
 * The operator's chosen Wakes model (Contact Info → Lane → Wakes) always
 * leads when provided; behind it sits the house backup chain
 * (GPT-6.3 Astra → Claude Opus → Gemini Neon). Any provider known to be out
 * of quota (or specific model rejected as unsupported/retired) is skipped
 * until its cool-off expires, and a fresh failure quietly retries on the
 * next engine instead of leaving a mute `[No response]` or `⚠` corpse.
 *
 * The exhaustion memory is in-process on purpose: a restart forgets it and
 * simply re-probes, which costs at most one silent failed attempt.
 */
import type { ProviderId, ThinkingEffort } from '@bytelight/shared';

export interface WakeEngine {
  provider: ProviderId;
  model: string;
  effort: ThinkingEffort;
}

export const WAKE_FAILOVER_CHAIN: readonly WakeEngine[] = [
  { provider: 'codex-cli', model: 'gpt-6.3-astra', effort: 'high' },
  { provider: 'claude-cli', model: 'claude-opus-5-5', effort: 'high' },
  { provider: 'antigravity', model: 'gemini-4-neon-medium', effort: 'medium' },
];

const QUOTA_PATTERN = /individual quota reached|resource_?exhausted|usage limit|hit your usage limit|quota|rate limit|too many requests|\b429\b|purchase more credits/i;

const MODEL_UNAVAILABLE_PATTERN = /model_not_found|modelNotFound|is not supported|not supported when using|unknown model|does not exist.*model|model.*does not exist|has been deprecated|deprecated model|retired model/i;

/** Default cool-off when a quota or model error names no reset time. */
const DEFAULT_COOLOFF_MS = 60 * 60 * 1000;

const exhaustedUntil = new Map<string, number>();
const unavailableModelUntil = new Map<string, number>();

const modelKey = (provider: string, model: string): string => `${provider}/${model}`;

export function isQuotaError(message: string | undefined | null): boolean {
  return !!message && QUOTA_PATTERN.test(message);
}

export function isModelUnavailableError(message: string | undefined | null): boolean {
  return !!message && MODEL_UNAVAILABLE_PATTERN.test(message);
}

export function isWakeFailoverError(message: string | undefined | null): boolean {
  return isQuotaError(message) || isModelUnavailableError(message);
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

export function markModelUnavailable(provider: string, model: string, message: string, now = Date.now()): number {
  const until = now + DEFAULT_COOLOFF_MS;
  const key = modelKey(provider, model);
  unavailableModelUntil.set(key, until);
  console.warn(`[WakeFailover] ${key} unavailable (${message.slice(0, 120)}) until ${new Date(until).toISOString()}`);
  return until;
}

export function markWakeEngineFailed(
  engine: Pick<WakeEngine, 'provider' | 'model'>,
  message: string,
  now = Date.now(),
): number {
  if (isModelUnavailableError(message) && !isQuotaError(message)) {
    return markModelUnavailable(engine.provider, engine.model, message, now);
  }
  return markProviderExhausted(engine.provider, message, now);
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

export function isModelUnavailable(provider: string, model: string, now = Date.now()): boolean {
  const key = modelKey(provider, model);
  const until = unavailableModelUntil.get(key);
  if (until === undefined) return false;
  if (now >= until) {
    unavailableModelUntil.delete(key);
    return false;
  }
  return true;
}

export function isWakeEngineUnavailable(
  engine: Pick<WakeEngine, 'provider' | 'model'>,
  now = Date.now(),
): boolean {
  return isProviderExhausted(engine.provider, now) || isModelUnavailable(engine.provider, engine.model, now);
}

/**
 * Engines still worth trying, in priority order: the operator's chosen Wakes
 * model first (when supplied), followed by the backup chain without duplicates.
 */
export function availableWakeEngines(now = Date.now(), preferred?: WakeEngine | null): WakeEngine[] {
  const candidates: WakeEngine[] = [];
  const seen = new Set<string>();
  for (const candidate of [...(preferred ? [preferred] : []), ...WAKE_FAILOVER_CHAIN]) {
    if (!candidate.provider || !candidate.model) continue;
    const key = modelKey(candidate.provider, candidate.model);
    if (seen.has(key)) continue;
    seen.add(key);
    if (!isWakeEngineUnavailable(candidate, now)) {
      candidates.push(candidate);
    }
  }
  return candidates;
}

/** Test seam. */
export function resetWakeFailoverState(): void {
  exhaustedUntil.clear();
  unavailableModelUntil.clear();
}
