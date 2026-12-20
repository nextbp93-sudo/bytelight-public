// Session-local, no background worker. The caller must also check visibility,
// connectivity and whether a reply is outstanding before taking a turn.
export class Together {
  left = 0;
  until = 0;
  private ready = 0;
  private events = new Set<string>();
  start(now: number) {
    this.left = 6;
    this.ready = now;
    this.until = now + 600000;
    this.events.clear();
    this.notice('Together Mode began');
  }
  stop() {
    this.left = 0;
    this.events.clear();
  }
  notice(event: string) {
    if (this.left) this.events.add(event);
  }
  defer(now: number) {
    this.ready = now + 30000;
  }
  next(now: number) {
    if (now >= this.until) this.stop();
    if (!this.left || now < this.ready || !this.events.size) return null;
    const reason = [...this.events].join('; ');
    this.events.clear();
    this.left--;
    this.defer(now);
    return reason;
  }
}
