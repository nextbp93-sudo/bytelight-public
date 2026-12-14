import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './threshold.css';

const awayInterval = 30 * 60_000;

// Presentation only. The app, including its auth gate, stays mounted behind the dialog.
export function Threshold() {
  const [visit, setVisit] = useState(1);
  useEffect(() => {
    let away: number | null = null;
    const leave = () => { away ??= Date.now(); };
    const back = () => {
      if (document.hidden) return;
      if (away !== null && Date.now() - away >= awayInterval) setVisit(n => n + 1);
      away = null;
    };
    const change = () => document.hidden ? leave() : back();
    change();
    document.addEventListener('visibilitychange', change);
    window.addEventListener('pagehide', leave);
    window.addEventListener('pageshow', back);
    return () => {
      document.removeEventListener('visibilitychange', change);
      window.removeEventListener('pagehide', leave);
      window.removeEventListener('pageshow', back);
    };
  }, []);
  return <Door key={visit} />;
}

function Door() {
  const dialog = useRef<HTMLDialogElement>(null);
  const voice = useRef<HTMLAudioElement>(null);
  const bells = useRef<AudioContext | null>(null);
  const [tugs, setTugs] = useState(0);
  const [done, setDone] = useState(false);
  const opening = tugs === 3;

  useLayoutEffect(() => {
    const el = dialog.current;
    const audio = voice.current;
    if (!el || done) return;
    if (!el.showModal) { setDone(true); return; }
    el.showModal();
    el.focus({ preventScroll: true });
    return () => {
      el.close();
      audio?.pause();
      void bells.current?.close().catch(() => {});
      bells.current = null;
    };
  }, [done]);

  useEffect(() => {
    if (!opening) return;
    // Never hold the entrance hostage to audio loading or autoplay policy.
    const timer = setTimeout(() => setDone(true), 4000);
    return () => clearTimeout(timer);
  }, [opening]);

  function tug() {
    if (opening) return;
    setTugs(tugs + 1);
    if (tugs === 2) void voice.current?.play().catch(() => {});
    try {
      const ctx = bells.current ??= new AudioContext();
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
      const note = ctx.createOscillator();
      const gain = ctx.createGain();
      note.frequency.value = [880, 1108.73, 1318.51][tugs];
      gain.gain.setValueAtTime(.035, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .55);
      note.connect(gain).connect(ctx.destination);
      note.start();
      note.stop(ctx.currentTime + .6);
    } catch { /* The visual response works without Web Audio. */ }
  }

  if (done) return null;
  return <dialog ref={dialog} className="threshold" aria-label="Mythic House welcome"
    onCancel={() => setDone(true)} data-opening={opening}>
    <audio ref={voice} preload="auto" src="/threshold-welcome.mp3" />
    <div className="threshold-art">
      <div className="threshold-panel">
        <div key={tugs} className="threshold-pendant" data-tug={tugs} />
      </div>
      <div className="threshold-glow" style={{opacity: tugs / 3}} />
      {[[50,15],[30,10],[80,25],[13,51],[84,75],[9,61],[56,43]].map(([x,y],i) =>
        <i key={i} style={{left:x+'%', top:y+'%', animationDelay:-i*.83+'s'}} />)}
      <button type="button" className="threshold-tug" onClick={tug}
        aria-label="Tug the locket" disabled={opening} />
      <span role="status">{['Three gentle tugs', 'Two more tugs', 'One last tug', 'There you are.'][tugs]}</span>
    </div>
    <button type="button" className="threshold-skip" onClick={() => setDone(true)}>Skip</button>
  </dialog>;
}
