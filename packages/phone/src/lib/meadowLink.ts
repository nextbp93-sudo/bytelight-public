import { apiFetch } from '../bytelight/api';
import { canSeek } from './meadow';
import type { WalkSession, Goal } from './meadow';

export async function link(
  thread: string,
  token: string,
  world: WalkSession,
  live: () => boolean,
  say: (s: string) => void,
) {
  let closed = false,
    moved = false;
  const end = Date.now() + 90000;
  const active = () => !closed && live() && Date.now() < end;
  async function exchange(op: string, reply?: unknown) {
    const result = await apiFetch('/api/elsewhere', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ thread, token, op, reply }),
      signal: AbortSignal.timeout(6000),
    });
    if (!result.ok) throw Error('No meadow connection');
    return result.json();
  }
  function close() {
    closed = true;
    void exchange('close').catch(() => {});
    return moved;
  }
  async function run() {
    let reply: { id: string; text?: string; image?: string } | undefined;
    while (active()) {
      try {
        const cmd = await exchange('poll', reply);
        if (!active()) break;
        if (!cmd.id) {
          reply = undefined;
          await new Promise((resolve) => setTimeout(resolve, 650));
          continue;
        }
        if (reply?.id === cmd.id) continue;
        reply = { id: cmd.id };
        if (world.seeking && !canSeek(cmd.action)) {
          reply.text = 'Unavailable during hide-and-seek.';
          continue;
        }
        if (cmd.action === 'look') {
          // Godot already supplies a JPEG. Keep Blob/FileReader only for Classic.
          if (world.lookJpeg) {
            try {
              reply.image = await world.lookJpeg();
            } catch (e) {
              reply.text = e instanceof Error ? e.message : 'unavailable';
              if (active()) say("Ash’s camera missed the shot. Try Look again.");
            }
          }
          const blob = world.lookJpeg ? undefined : await world.look?.();
          if (blob)
            reply.image = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result).split(',')[1]);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
          if (active() && world.seeking && reply.image && reply.image.length < 240000) world.sawFrame = true;
        } else if (cmd.action === 'listen') {
          reply.text = world.events?.join('; ') || 'Quiet meadow';
        } else if (cmd.action === 'speak') {
          say('Ash · ' + cmd.text);
          reply.text = 'Displayed';
        } else if (world.holding || world.approach) {
          reply.text =
            'Walking together or approaching. Finish the turn with [touch:release] before independent movement.';
        } else if (['left', 'right', 'step', 'stay', 'meet', 'pond', 'star'].includes(cmd.action)) {
          world.turn = cmd.action === 'left' ? 1 : cmd.action === 'right' ? -1 : 0;
          world.point = cmd.action === 'step' ? world.ahead?.() : undefined;
          world.goal = world.turn
            ? 'stay'
            : world.point
              ? 'go'
              : cmd.action === 'step'
                ? 'stay'
                : (cmd.action as Goal);
          world.revision++;
          moved = true;
          await new Promise<void>((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          );
          reply.text = 'Applied: ' + cmd.action + '; current movement: ' + world.goal;
        } else if (world.choose) {
          reply.text = world.choose(cmd.action);
          if (/^(Walking|Sitting|Standing)/.test(reply.text) || (cmd.action === 'bearings' && world.goal === 'go')) moved = true;
        } else {
          reply.text = 'Unavailable in Classic.';
        }
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 900));
      }
    }
  }
  await exchange('open');
  if (active()) void run();
  else close();
  return close;
}
