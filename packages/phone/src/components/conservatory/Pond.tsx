import React, { useEffect, useRef } from 'react';

export const colors = ['#ff813c', '#ffeede', '#4f5b7a', '#ffc540'];
type Fish = { x: number; y: number; heading: number; beat: number; size: number };
type Tap = { x: number; y: number; start: number };
const pi = Math.PI;
function paintFish(c: CanvasRenderingContext2D, fish: Fish, i: number) {
  const { x, y, heading, beat, size } = fish;
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(size, size);
  c.translate(24, 0);
  const bend = (a: number) => Math.sin(beat - a * 0.09) * a * a * 0.0029;
  const trace = (shape: number[][], fill: string | CanvasGradient, outline = '') => {
    c.beginPath();
    for (const [x, y] of shape) c.lineTo(-x, y + bend(x));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.lineWidth = 0.48;
      c.strokeStyle = outline;
      c.stroke();
    }
  };
  const spine = [0, 1, 3, 6, 10, 14, 18, 22, 26, 30, 34, 38, 42, 46, 49, 51];
  const widths = [0.5, 2.6, 4.2, 5.4, 6.4, 6.8, 6.6, 6.1, 5.5, 4.6, 3.7, 3, 2.3, 1.75, 1.5, 1];
  const body = spine.map((a, j) => [a, widths[j]]).concat(spine.map((a, j) => [a, -widths[j]]).reverse());
  c.save();
  c.translate(3, 5);
  trace(body, '#05192780');
  c.restore();
  const fin = i === 3 ? '#ffe791ba' : '#ffefd0ad';
  for (const side of [-1, 1]) {
    const flap = side * (12 + Math.sin(beat * 1.2) * 1.8);
    trace(
      [
        [10, side * 4],
        [13, flap * 0.82],
        [18, flap],
        [22, flap * 0.9],
        [19, side * 5],
      ],
      fin,
      '#fff5deab',
    );
    trace(
      [
        [27, side * 4],
        [34, side * 7],
        [32, side * 3],
      ],
      fin,
    );
    trace(
      [
        [46, 0],
        [52, side * 3],
        [59, side * 6.3],
        [64, side * 7],
        [60, side * 2],
        [56, 0],
      ],
      fin,
      '#fff5de9a',
    );
    for (let j = 0; j < 3; j++)
      trace(
        [
          [12, side * 5],
          [15 + j * 2, flap * 0.92],
          [13, side * 5],
        ],
        '#fff9e37a',
      );
  }
  const g = c.createLinearGradient(0, -7, 0, 7);
  g.addColorStop(0, '#914b2d');
  g.addColorStop(0.2, colors[i]);
  g.addColorStop(0.42, i === 2 ? '#9eb7c9' : '#fff3d7');
  g.addColorStop(0.67, colors[i]);
  g.addColorStop(1, '#a65730');
  trace(body, g, '#fff5c8ac');
  c.save();
  c.clip();
  const marks = [
    [6, -1, 5],
    [15, 3, 5],
    [21, -3, 6],
    [30, 2, 4],
    [39, -1, 4],
    [46, 0, 2],
  ];
  marks.forEach(([a, b, r], j) => {
    if (i === 1 && j > 0 && j !== 4) return;
    c.fillStyle =
      i === 2 ? (j % 2 ? '#1a1725' : '#ff762c') : i === 3 ? '#eda01c' : j === 2 && i === 0 ? '#2e1c2c' : '#ef4824';
    c.beginPath();
    c.ellipse(-a, b + bend(a), r * 1.1, r, 0.24, 0, 2 * pi);
    c.fill();
  });
  c.strokeStyle = '#fffce497';
  c.lineWidth = 0.5;
  for (let a = 10; a < 44; a += 2.6)
    for (let j = -1; j <= 1; j++) {
      c.beginPath();
      c.arc(-a - Math.abs(j), bend(a) + j * 2.7, 1.4, 1.6, 4.6);
      c.stroke();
    }
  trace(
    [
      [17, 0],
      [26, -1.6],
      [39, 0],
      [25, 0.7],
    ],
    '#ffecc484',
  );
  c.restore();
  for (const side of [-1, 1]) {
    c.fillStyle = '#271129';
    c.beginPath();
    c.arc(-5, side * 4, 1.05, 0, pi * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(-4.7, side * 4, 0.35, 0, pi * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-1, side * 2);
    c.quadraticCurveTo(1, side * 4, -3, side * 6);
    c.lineWidth = 0.45;
    c.strokeStyle = '#ffe5ae';
    c.stroke();
  }
  c.restore();
}

export function Pond({ feed, paused }: { feed: () => void; paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const aim = useRef<Tap | null>(null);
  const fish = useRef<Fish[]>(
    [0, 1, 2, 3].map((i) => ({
      x: [95, 170, 285, 230][i],
      y: [49, 100, 59, 34][i],
      heading: [0.2, -2.9, 2.8, -0.1][i],
      beat: i,
      size: [1.08, 0.92, 1, 0.8][i],
    })),
  );
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c || paused) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let last = 0,
      frame = 0;
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden || now - last < 32) return;
      const step = Math.min(0.06, (now - last) / 1000);
      last = now;
      const p = aim.current,
        age = p ? (now - p.start) / 1000 : 100;
      const feeding = p && age < 3.8;
      c.setTransform(2, 0, 0, 2, 0, 0);
      c.clearRect(0, 0, 400, 154);
      for (const [i, f] of fish.current.entries()) {
        const a = now * 0.00026 * (i % 2 ? -1 : 1) + i * 1.57;
        const tx = feeding ? p.x + Math.cos(i * 1.57) * 15 : 200 + 132 * Math.cos(a);
        const ty = feeding ? p.y + Math.sin(i * 1.57) * 11 : 77 + 41 * Math.sin(a * 1.5 + i);
        const dx = tx - f.x,
          dy = ty - f.y,
          distance = Math.hypot(dx, dy);
        if (!reduced.matches) {
          const yaw = Math.atan2(dy, dx) - f.heading;
          f.heading += Math.max(-3.7 * step, Math.min(3.7 * step, Math.atan2(Math.sin(yaw), Math.cos(yaw))));
          const speed = Math.min(feeding ? 103 : 39, Math.max(feeding ? 0 : 13, distance * (feeding ? 1.7 : 1)));
          f.x += step * speed * Math.cos(f.heading);
          f.y += step * speed * Math.sin(f.heading);
          f.beat += step * (3 + speed * 0.055);
          const radius = Math.hypot((f.x - 200) / 155, (f.y - 77) / 38);
          if (radius > 1) {
            f.x = 200 + (f.x - 200) / radius;
            f.y = 77 + (f.y - 77) / radius;
          }
        }
        paintFish(c, f, i);
      }
      if (p && feeding) {
        c.save();
        c.translate(p.x, p.y);
        c.scale(1, 0.54);
        for (let j = 0; j < 3; j++) {
          const t = age - j * 0.27;
          if (t < 0 || t > 1.9) continue;
          c.strokeStyle = 'rgba(255,237,196,' + (0.85 - t * 0.44) + ')';
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(0, 0, reduced.matches ? 12 : 6 + t * 43, 0, 2 * pi);
          c.stroke();
        }
        for (let j = 0; j < 8; j++) {
          if (age > 1.3 + 0.3 * j) continue;
          c.fillStyle = '#ffd38d';
          c.beginPath();
          c.arc(Math.sin(8 * j) * 13, Math.cos(j * 4) * 15, 2, 0, 2 * pi);
          c.fill();
        }
        c.restore();
      }
      if (reduced.matches && !feeding) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const start = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const node = canvas.current!;
    node.addEventListener('feed', start);
    reduced.addEventListener('change', start);
    start();
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener('feed', start);
      reduced.removeEventListener('change', start);
    };
  }, [paused]);
  return (
    <button
      type="button"
      aria-label="Feed the koi"
      className="cg-pond"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        aim.current = {
          x: e.detail ? ((e.clientX - r.left) / r.width) * 400 : 200,
          y: e.detail ? ((e.clientY - r.top) / r.height) * 154 : 77,
          start: performance.now(),
        };
        canvas.current?.dispatchEvent(new Event('feed'));
        feed();
      }}
    >
      <canvas width="800" height="308" ref={canvas} />
    </button>
  );
}
