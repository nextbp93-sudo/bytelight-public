import React, { useEffect, useId, useState } from 'react';
import { apiFetch } from '../bytelight/api';

// Keep the original artwork in the owner's private theme library.
export function useMoonArt(active = true) {
  const [src,setSrc] = useState<string>();
  useEffect(() => {
    if (!active) return;
    const abort = new AbortController();
    apiFetch('/api/theme-assets',{signal:abort.signal})
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const art = data?.assets?.find((a:{name:string}) => a.name === 'starlight-moon.jpg');
        if (!abort.signal.aborted && art?.url?.startsWith('/api/theme-assets/')) setSrc(art.url);
      }).catch(() => { /* Offline: keep the phase visible in pearl. */ });
    return () => abort.abort();
  },[active]);
  return active ? src : undefined;
}

export function MoonPearl({ path, src }: {path:string; src?:string}) {
  const id = useId();
  // Map the disc in the 717 x 1280 portrait (centre 358, 647; radius 332)
  // onto the phase geometry. One shadow, so texture survives on both sides.
  return <svg className="lunar-pearl" viewBox="-8 -8 116 116" aria-hidden="true">
    <defs><clipPath id={id}><circle cx="50" cy="50" r="45"/></clipPath></defs>
    <g clipPath={'url(#'+id+')'}>
      <circle cx="50" cy="50" r="45" fill="#ffe7c6"/>
      {src && <image href={src} x="1.47" y="-37.7" width="97.2" height="173.5"/>}
      <path d={'M0 0H100V100H0Z '+path} fillRule="evenodd" fill="#170b24" opacity=".88"/>
    </g>
    <circle cx="50" cy="50" r="45" fill="none" stroke="#ffdbb6" strokeOpacity=".55" strokeWidth=".7"/>
  </svg>;
}
