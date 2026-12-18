import { useEffect, useState, type RefObject } from 'react';
import { useReducedMotion } from 'motion/react';
import { destination } from '../lib/house-magic';

export function usePipZoomies(ref: RefObject<HTMLButtonElement | null>, enabled: boolean, onHeist?: () => void) {
  const reduced = useReducedMotion();
  const [napping, nap] = useState(false);
  useEffect(() => {
    const pip = ref.current;
    const meadow = pip?.parentElement?.parentElement?.querySelector<HTMLElement>('[data-meadow]');
    if (!pip || !meadow || !enabled || reduced || !pip.animate) return;
    let timer: number;
    let sleep: number;
    let flight: Animation | undefined;
    let previous = 0;
    const rest = () => {
      window.clearTimeout(sleep);
      nap(false);
      sleep = window.setTimeout(() => nap(true), 16000);
    };
    const home = () => {
      flight?.cancel();
      flight = undefined;
      delete pip.dataset.running;
      pip.querySelector('.pip-loot')?.remove();
    };
    function run(x?: number, y?: number) {
      if (!pip || flight || document.hidden || document.querySelector('dialog[open]')) return;
      rest();
      const rect = pip.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      if (cy < 145 || innerWidth < 180) return;
      const side = Math.random() < .5 ? -1 : 1;
      const heist = x === undefined;
      const target = destination(innerWidth, cy, x ?? cx + side * innerWidth * .32, y ?? cy * .68);
      const dx = target.x - cx, dy = target.y - cy;
      const escape = -Math.sign(dx || 1) * (innerWidth / 2 - 50);
      const point = (x: number, y: number) => 'translate(' + x + 'px,' + y + 'px)';
      const duration = heist ? 3600 : 1850;
      if (heist) {
        // A wallpaper star stays still as Pip approaches, then rides under his chin.
        const loot = document.createElement('i');
        loot.className = 'pip-loot';
        loot.setAttribute('aria-hidden','true');
        pip.append(loot);
        loot.animate([
          {transform:point(dx,dy), offset:0},
          {transform:point(dx,dy), offset:.16},
          {transform:point(0,0), offset:.42},
          {transform:'scale(1.5) rotate(90deg)',offset:.5},
          {transform:'scale(1)',offset:.85},
          {transform:'scale(0)', offset:1}
        ], {duration,fill:'forwards'});
      }
      pip.dataset.running = heist ? 'heist' : 'chase';
      flight = pip.animate([
        {transform:point(0,0),offset:0},
        {transform:point(0,0),offset:heist ? .16 : .02},
        {transform:point(dx,dy),offset:.42},
        {transform:point(dx,dy),offset:.54},
        {transform:point(heist ? escape : dx * .55,dy * .56),offset:.8},
        {transform:point(0,0),offset:1}
      ], {duration});
      flight.onfinish = () => { home(); if (heist) onHeist?.(); };
    }
    const chase = (e: MouseEvent) => {
      if (e.target === meadow) run(e.clientX, e.clientY);
    };
    const pursuit = () => run(innerWidth * .74, cyTarget());
    function cyTarget() { return (pip?.getBoundingClientRect().top ?? innerHeight) * .55; }
    window.addEventListener("banana-chase", pursuit);
    const pet = () => {
      rest();
      const now = Date.now();
      if (now - previous < 500) run();
      previous = now;
    };
    const schedule = (delay: number) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        run();
        schedule(45000 + Math.random() * 45000);
      }, delay);
    };
    const visibility = () => {
      if (document.hidden) { home(); window.clearTimeout(timer); }
      else schedule(10000);
    };
    schedule(10000);
    rest();
    pip.addEventListener('click', pet);
    meadow.addEventListener('click', chase);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      home();
      window.clearTimeout(timer);
      window.clearTimeout(sleep);
      pip.removeEventListener('click', pet);
      window.removeEventListener("banana-chase", pursuit);
      meadow.removeEventListener('click', chase);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [ref, enabled, reduced, onHeist]);
  return enabled && !reduced && napping;
}
