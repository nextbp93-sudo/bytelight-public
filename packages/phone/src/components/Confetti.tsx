import React, { useEffect, useRef } from 'react';

// One transparent layer instead of hundreds of independently composited elements.
export function Confetti({ burst }: { burst: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const palette = ['#ff457f', '#ffcb31', '#87faff', '#94ff5a', '#c680ff', '#ff87d2', '#fff1aa'];
    const pieces = Array.from({ length: burst ? 420 : 200 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      angle: Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random(),
      color: palette[i % palette.length],
      size: 3 + Math.random() * 4,
      kind: i % 9,
    }));
    let frame = 0,
      start = performance.now(),
      last = -100;
    function draw(now: number) {
      if (!ctx || reduced.matches || document.hidden) return;
      const age = (now - start) / 1000;
      if (burst && age > 3.5) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
      frame = requestAnimationFrame(draw);
      if (now - last < 30) return;
      last = now;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      if (burst && age < 0.55) return;
      for (const p of pieces) {
        const t = age - 0.55;
        const a = p.angle + age * 5 * p.speed;
        const x = burst
          ? w * 0.56 + Math.cos(p.angle) * p.speed * t * w * 0.8
          : w * p.x + 22 * Math.sin(a * 0.5);
        const y = burst
          ? h * (0.43 + (0.64 * t - Math.sin(p.angle) * p.speed * 0.95) * t)
          : ((p.y + age * p.speed * 0.24) % 1) * (h + 36) - 18;
        if (y > h + 18 || y < -18 || x < -18 || x > w + 18) continue;
        const r = p.size;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a);
        ctx.fillStyle = p.color;
        if (p.kind === 0) {
          ctx.fillRect(-r, -1, 2 * r, 2);
          ctx.fillRect(-1, -r, 2, 2 * r);
        } else if (p.kind === 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI);
          ctx.stroke();
        } else {
          ctx.scale(0.25 + Math.abs(Math.sin(a)), 1);
          ctx.fillRect(-r / 2, -r, r, 2 * r);
          ctx.fillStyle = '#ffffff99';
          ctx.fillRect(-r / 2, -r, r, 2);
        }
        ctx.restore();
      }
    }
    function resume() {
      cancelAnimationFrame(frame);
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
    }
    resume();
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener('change', resume);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
      reduced.removeEventListener('change', resume);
    };
  }, [burst]);
  return <canvas ref={ref} />;
}
