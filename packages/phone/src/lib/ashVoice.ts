import { apiFetch } from '../bytelight/api';

const key = 'bytelight.elsewhere.voice.v1';
const silence = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
type Clip = Pick<HTMLAudioElement, 'src' | 'play' | 'pause' | 'onended' | 'onerror'>;

// The words are always on screen; this only adds sound. iPhone lets one audio
// element keep playing later if it was first started inside a real tap.
export class AshVoice {
  on = false;
  private clip?: Clip;
  private queue: { id: string; line: number; at: number }[] = [];
  private busy = false;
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
  // Call from any tap; harmless after the first one.
  unlock() {
    if (!this.on || this.clip) return;
    const clip = this.make();
    clip.src = silence;
    clip.play().catch(() => {
      if (this.clip === clip) this.clip = undefined;
    });
    this.clip = clip;
  }
  toggle() {
    this.on = !this.on;
    try {
      this.store.setItem(key, this.on ? 'on' : 'off');
    } catch {
      /* Private storage can be full. */
    }
    if (this.on) this.unlock();
    else this.hush();
    return this.on;
  }
  hush() {
    this.turn++;
    this.queue = [];
    this.busy = false;
    this.clip?.pause();
    this.finish?.();
  }
  speak(id: string | undefined, line = 0) {
    if (!this.on || !this.clip || !id) return;
    this.queue.push({ id, line, at: Date.now() });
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
      const clip = this.clip;
      if (!url || !clip || turn !== this.turn) continue;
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
        clip.play().catch(end);
      });
    }
    if (turn === this.turn) this.busy = false;
  }
}
