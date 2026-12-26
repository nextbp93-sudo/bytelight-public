import { apiFetch } from '../bytelight/api';

const key = 'bytelight.elsewhere.voice.v1';
// 20 ms of real silence, the same clip read-aloud uses. iPhone refuses an empty one.
// It must be a blob: the house's security header refuses data: audio, which is
// why the first two versions were silent on a real phone.
const wav =
  'UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
let silence = '';
function quietClip() {
  return (silence ||= URL.createObjectURL(
    new Blob([Uint8Array.from(atob(wav), (c) => c.charCodeAt(0))], { type: 'audio/wav' }),
  ));
}
type Clip = Pick<HTMLAudioElement, 'src' | 'play' | 'pause' | 'onended' | 'onerror'>;

// The words are always on screen; this only adds sound. iPhone lets one audio
// element keep playing later if it was first started inside a real tap.
export class AshVoice {
  on = false;
  private clip?: Clip;
  private queue: { id: string; line: number; at: number }[] = [];
  private busy = false;
  private ready = false;
  private missed?: string;
  private last?: { id: string; line: number; at: number };
  private turn = 0;
  private finish?: () => void;
  constructor(
    private store: Pick<Storage, 'getItem' | 'setItem'>,
    private make: () => Clip = () => new Audio(),
    private fetchUrl = async (id: string, line: number): Promise<string | undefined> => {
      const res = await apiFetch('/api/elsewhere/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, line }),
        signal: AbortSignal.timeout(20000),
      });
      return res.status === 200 ? (await res.json()).url : undefined;
    },
  ) {
    try {
      this.on = store.getItem(key) === 'on';
    } catch {
      /* Quiet by default. */
    }
  }
  // Call from any tap. A line the phone refused to play is played by the next one.
  unlock() {
    if (!this.on || this.ready) return;
    const clip = (this.clip ??= this.make());
    clip.src = this.missed ?? quietClip();
    this.missed = undefined;
    this.ready = true;
    clip.play().catch(() => {
      // A real line taking over also interrupts the silent clip; that is fine.
      if (clip.src === silence) this.ready = false;
    });
  }
  toggle() {
    this.on = !this.on;
    try {
      this.store.setItem(key, this.on ? 'on' : 'off');
    } catch {
      /* Private storage can be full. */
    }
    if (this.on) {
      this.unlock();
      // Say the last thing again, so she hears straight away whether it works.
      if (this.last && Date.now() - this.last.at < 600000) this.speak(this.last.id, this.last.line);
    }
    else this.hush();
    return this.on;
  }
  hush() {
    this.turn++;
    this.queue = [];
    this.missed = undefined;
    this.busy = false;
    this.clip?.pause();
    this.finish?.();
  }
  speak(id: string | undefined, line = 0) {
    if (!id) return;
    this.last = { id, line, at: Date.now() };
    if (!this.on) return;
    this.queue.push({ ...this.last });
    if (!this.busy) void this.run();
  }
  private async run() {
    const turn = this.turn;
    this.busy = true;
    while (turn === this.turn && this.queue.length) {
      const next = this.queue.shift()!;
      // A line that waited too long would no longer match what he is doing.
      if (Date.now() - next.at > 25000) continue;
      const url = await this.fetchUrl(next.id, next.line).catch(() => undefined);
      if (!url || turn !== this.turn) continue;
      const clip = this.clip;
      if (!clip || !this.ready) {
        this.missed = url;
        continue;
      }
      await new Promise<void>((done) => {
        const limit = setTimeout(done, 60000);
        const end = () => {
          clearTimeout(limit);
          done();
        };
        this.finish = end;
        clip.onended = end;
        clip.onerror = end;
        clip.src = url;
        clip.play().catch(() => {
          this.ready = false;
          this.missed = url;
          end();
        });
      });
    }
    if (turn === this.turn) this.busy = false;
  }
}
