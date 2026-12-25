import { randomUUID } from 'node:crypto';
import type { BeltResult } from './chat-tool-belt.js';

// A phone offers one short-lived turn. No durable frames or background queue.
const actions = ['look', 'left', 'right', 'meet', 'pond', 'star', 'stay', 'step', 'speak', 'listen', 'bearings', 'home', 'den', 'sunroom', 'kitchen', 'sit', 'stand', 'heartwood', 'coast', 'peaks', 'wildlands'];
const fail = (result: string): BeltResult => ({ ok: false, result });
type Pending = {
  id: string;
  action: string;
  text: string;
  expires: number;
  finish: (answer: BeltResult) => void;
};
export class MeadowLink {
  private current?: { token: string; thread: string; until: number; left: number; pending?: Pending };
  exchange(
    thread: string,
    token: string,
    op: string,
    reply?: { id?: string; image?: string; text?: string },
  ) {
    let s = this.current;
    if (op === 'open') {
      s?.pending?.finish(fail('Session replaced'));
      this.current = { thread, token, until: Date.now() + 90000, left: 10 };
      return {};
    }
    if (!s || s.thread !== thread || token !== s.token || Date.now() >= s.until) return null;
    if (op === 'close') {
      s.pending?.finish(fail('Session closed'));
      this.current = undefined;
      return {};
    }
    if (op !== 'poll') return null;
    const p = s.pending;
    if (!p) return {};
    if (reply?.id === p.id) {
      const data = reply.image;
      if (Date.now() >= p.expires) p.finish(fail('Expired'));
      else if (p.action === 'look') {
        p.finish(
          typeof data === 'string' && data.length < 240000 && /^\/9j\/[A-Za-z0-9+/=]+$/.test(data)
            ? { ok: true, result: 'Current Ash eye-level view', images: [{ mimeType: 'image/jpeg', data }] }
            : fail('No meadow image: ' + (typeof data === 'string' ? 'invalid JPEG or size' :
              ['empty capture','oversize capture','invalid capture','capture timeout','interrupted capture','incomplete chunks'].includes(reply.text ?? '') ? reply.text : 'unavailable')),
        );
      } else
        p.finish(
          typeof reply.text === 'string' && reply.text
            ? { ok: true, result: reply.text.slice(0, 400) }
            : fail('Not applied'),
        );
      return {};
    }
    return { id: p.id, action: p.action, text: p.text };
  }
  async call(thread: string | undefined, args: Record<string, unknown>): Promise<BeltResult> {
    const s = this.current;
    if (!s || !thread || s.thread !== thread || args.token !== s.token || Date.now() >= s.until)
      return fail('No matching active Together turn');
    const action = args.action,
      text = typeof args.text === 'string' ? args.text.trim().slice(0, 180) : '';
    if (typeof action !== 'string' || !actions.includes(action) || (action === 'speak' && !text))
      return fail('Invalid action');
    if (s.pending || !s.left) return fail('One action at a time; ten per turn');
    s.left--;
    return new Promise((resolve) => {
      const id = randomUUID(),
        delay = Math.min(8500, s.until - Date.now());
      const finish = (answer: BeltResult) => {
        clearTimeout(timer);
        if (s.pending?.id === id) s.pending = undefined;
        resolve(answer);
      };
      const timer = setTimeout(() => finish(fail('Phone did not confirm action')), delay);
      s.pending = { id, action, text, expires: Date.now() + delay, finish };
    });
  }
}
export const meadowLink = new MeadowLink();
export const meadowSchema = {
  name: 'elsewhere',
  description:
    'Only during an Elsewhere meadow Together invitation: use its token. look returns a live image from Ash, left/right stop and rotate 90°, step walks forward, meet follows Jaclyn, pond/star walk to a destination, stay stops, speak displays text, listen reads game events. In Godot outside hunts: bearings reports your own room and posture. home, den, sunroom, kitchen, heartwood, coast, peaks, wildlands begin a walk; sit uses a local sofa or dining chair, stand releases it. Confirm arrival with bearings. Wait for each result.',
  input_schema: {
    type: 'object',
    properties: {
      token: { type: 'string' },
      action: { type: 'string', enum: actions },
      text: { type: 'string' },
    },
    required: ['token', 'action'],
  },
};
