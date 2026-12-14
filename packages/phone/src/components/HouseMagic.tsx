import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { lightPosition } from '../lib/house-magic';
import './house-magic.css';

export function HouseMagic({ foil, tilt, dust }: { foil: boolean; tilt: boolean; dust: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const host = layer.current;
    if (!host || reduced || (!foil && !dust)) return;
    const house = host.parentElement!;
    const shine = (x: number, y: number) => {
      house.style.setProperty('--foil-x', x + '%');
      house.style.setProperty('--foil-y', y + '%');
    };
    let baseline: [number, number] | undefined;
    let last = -Infinity;
    const angle = ({gamma, beta, timeStamp}: DeviceOrientationEvent) => {
      if (document.hidden || gamma == null || beta == null || timeStamp - last < 48) return;
      last = timeStamp;
      baseline ??= [gamma, beta];
      shine(lightPosition(gamma - baseline[0]), lightPosition(beta - baseline[1]));
    };
    const move = (e: PointerEvent) => {
      if (!e.isPrimary || !foil) return;
      shine(100 * e.clientX / innerWidth, 100 * e.clientY / innerHeight);
    };
    const tap = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
      const jewel = e.target.closest('.bytelight-app-tile,.bytelight-dock-tile');
      if (jewel && foil) move(e);
      if (!dust || (!jewel && !e.target.closest('.perch-fox,.bytelight-send-button,.bytelight-dock-button,[data-meadow]'))) return;
      if (e.target.closest('[data-widget-cell],input,textarea,button:disabled')) return;
      if (host.childElementCount >= 35) return;
      for (let i = 0; i < 7; i++) {
        const star = document.createElement('i');
        const a = (i + Math.random() * .5) * Math.PI * 2 / 7;
        const r = 24 + Math.random() * 30;
        star.style.left = e.clientX + 'px';
        star.style.top = e.clientY + 'px';
        star.style.setProperty('--dx', Math.cos(a) * r + 'px');
        star.style.setProperty('--dy', Math.sin(a) * r - 12 + 'px');
        star.onanimationend = star.onanimationcancel = () => star.remove();
        host.append(star);
      }
    };
    if (foil) {
      house.classList.add('house-foil');
      if (tilt) window.addEventListener('deviceorientation', angle);
      house.addEventListener('pointermove', move, {passive:true});
    }
    house.addEventListener('pointerdown', tap, {capture:true, passive:true});
    return () => {
      window.removeEventListener('deviceorientation', angle);
      house.removeEventListener('pointermove', move);
      house.removeEventListener('pointerdown', tap, true);
      house.classList.remove('house-foil');
      house.style.removeProperty('--foil-x');
      house.style.removeProperty('--foil-y');
      host.replaceChildren();
    };
  }, [foil, tilt, dust, reduced]);
  return <div className="house-dust" ref={layer} aria-hidden="true" />;
}
