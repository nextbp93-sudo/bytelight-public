import { getConfig, setConfig } from './db/config.js';

const key = 'orchestrator.justUsUntil';
export const idleMs = 30 * 60_000;
export function justUs(now = Date.now()) {
  const until = Number(getConfig(key));
  return { active: Number.isFinite(until) && until > now, until: until || 0 };
}
export function setJustUs(active: boolean, now = Date.now()) {
  setConfig(key, String(active ? now + idleMs : 0));
  return justUs(now);
}
export function renewJustUs(threadId: string, now = Date.now()) {
  if (justUs(now).active && getConfig('app.routingThreadId') === threadId) setJustUs(true, now);
}

// Never sleep inside QueryQueue: that would block the very conversation we protect.
export async function waitForOpen() {
  while (justUs().active) await new Promise(resolve => setTimeout(resolve, 2000));
}

export async function guardedWake(
  enqueue: (job: () => Promise<string>) => Promise<string>,
  run: () => Promise<string>,
  bypass = false,
) {
  if (bypass) return enqueue(run);
  for (;;) {
    if (justUs().active) await waitForOpen();
    let parked = false;
    const result = await enqueue(async () => {
      if (!justUs().active) return run();
      parked = true;
      return '';
    });
    if (!parked) return result;
  }
}
