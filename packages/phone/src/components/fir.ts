// Draw once per mount. A fixed seed keeps the same crooked boughs every year.
export function paintFir(canvas: HTMLCanvasElement, night: boolean) {
  const c = canvas.getContext('2d')!;
  c.setTransform(3, 0, 0, 3, 0, 0);
  c.clearRect(0, 0, 360, 460);
  let seed = 1987;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const batches = new Map<string, Path2D>();
  function flush() {
    for (const [key, path] of batches) {
      const [color, width] = key.split(':');
      c.strokeStyle = color;
      c.lineWidth = Number(width);
      c.stroke(path);
    }
    batches.clear();
  }
  function line(x: number, y: number, u: number, v: number, color: string, w: number) {
    const key = color + ':' + w;
    if (!batches.has(key)) batches.set(key, new Path2D());
    const path = batches.get(key)!;
    path.moveTo(x, y);
    path.lineTo(u, v);
  }
  function glow(x: number, y: number, size: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, color);
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  glow(180, 240, 220, '#bc8e5677');
  for (let i = 0; i < 120; i++) glow(360 * r(), 450 * r(), 1 + r() * 3, '#ffe6bd');
  c.beginPath();
  c.ellipse(180, 424, 136, 24, 0, 0, 7);
  c.fillStyle = '#561d35';
  c.fill();
  c.strokeStyle = '#bd9158';
  c.lineWidth = 1;
  c.stroke();
  line(180, 49, 180, 424, '#4f3020', 12);
  for (let row = 18; row >= 0; row--) {
    const y = 49 + row * 17;
    for (let j = 0; j < 9; j++) {
      const dx = (j % 2 ? 1 : -1) * (16 + row * 7.6) * (1 - j * 0.095) * (0.85 + r() * 0.23);
      const dy = 15 + row * 1.65 + r() * 21;
      const steps = 12 + row * 2;
      for (let k = 0; k < steps; k++) {
        const t = k / steps,
          x = 180 + dx * t,
          v = y + dy * Math.sin(t * 2.05);
        const a = Math.atan2(dy * 1.7 * Math.cos(t * 2.05), dx) + (k % 2 ? 1 : -1) * r() * 1.2;
        const len = 10 + r() * 17;
        const col = ['#0a201e', '#14372e', '#255443', '#39604b', '#54775c'][Math.floor(r() * 4)];
        line(x, v, x + len * Math.cos(a), v + len * Math.sin(a), '#33291d', 1.7);
        for (let n = 0; n < 30; n++) {
          const b = a + (n % 2 ? 1 : -1) * (0.25 + r()),
            d = (n * len) / 30;
          const u = x + d * Math.cos(a),
            w = v + d * Math.sin(a),
            l = 4 + r() * 8;
          line(u, w, u + l * Math.cos(b), w + l * Math.sin(b), r() < 0.075 ? '#94a17b' : col, 0.8);
        }
      }
    }
    flush();
  }
  for (let i = 0; i < 8; i++) {
    const span = 26 + 16 * i;
    const y = 88 + i * 40;
    const pos = (t: number) => y + 17 * Math.sin(Math.PI * t) + (i % 2 ? 1 : -1) * 12 * (t - 0.5);
    for (let k = 0; k < 80; k++) {
      line(
        180 - span + (2 * span * k) / 80,
        pos(k / 80),
        180 - span + (2 * span * (k + 1)) / 80,
        pos((k + 1) / 80),
        '#c79959',
        0.8,
      );
    }
    flush();
    for (let k = 0; k < 4 + i * 2; k++) {
      const t = (k + r() * 0.55) / (4 + i * 2),
        x = 180 - span + 2 * span * t,
        v = pos(t);
      glow(x, v, night ? 24 : 15, k % 5 ? '#ffa229cf' : '#efbfffaa');
      glow(x, v, 6, '#ffd477');
      glow(x, v, 3.5, '#ffffff');
      c.fillStyle = '#fffbd2';
      c.beginPath();
      c.arc(x, v, 1.6, 0, 7);
      c.fill();
    }
  }
  glow(180, 37, 53, '#ffcd68');
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      d = i % 2 ? 18 : 31;
    line(180, 37, 180 + d * Math.cos(a), 37 + d * Math.sin(a), '#fff3be', 1.6);
  }
  flush();
  glow(180, 37, 12, 'white');
}
