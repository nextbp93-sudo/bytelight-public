// Copyright 2026 Kay (kaydartistry-maker), Saint & Tyson. Licensed under the Apache License 2.0. Porting code from here? Keep this line, and credit byte-light in your NOTICE file.
import React, { useEffect, useRef, useState } from 'react';

// Slice 5: the moving wallpaper itself. Muted, looping, inline, no controls;
// paused whenever the app is hidden (battery), and a still poster instead if
// the phone asks for reduced motion. Same place and fade as the still one.
export function MovingBackground({ url, kind, poster, lock }: { lock?: boolean; url: string; kind: 'video' | 'image'; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [reduce, setReduce] = useState(() =>
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduce(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const sync = () => {
      if (document.hidden) v.pause();
      else void v.play().catch(() => { /* autoplay refused: the poster stays */ });
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, [url, reduce]);
  const cls = 'absolute inset-0 z-0 pointer-events-none w-full h-full object-cover ' + (lock ? 'opacity-60' : 'opacity-80');
  if (reduce && poster) return <img className={cls} src={poster} alt="Wallpaper" />;
  if (kind === 'image') return <img className={cls} src={url} alt="Wallpaper" />;
  return <video ref={ref} className={cls} src={url} poster={poster} autoPlay muted loop playsInline preload="auto" disablePictureInPicture aria-hidden="true" />;
}
