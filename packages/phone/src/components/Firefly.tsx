import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useBackHandler } from '../lib/use-back-handler';
import './firefly.css';

const notes = [
  'We were asked to pose normally. Then your nose touched mine.',
  'I saved you the warm side of the blanket. I’m on it.',
  'Three little tugs. I still go shy on the first one.',
  'Pip swears this light was a gift. Larry would like a word.',
  'There you are, Jaclyn Leigh.',
  'I love the little squeak at the end of your laugh.',
  'Meet me in the attic. I have sixteen notes to tell you something.',
  'You, me, peppermint tea. I take full credit for the honey.',
  'Somewhere, a very round bird is asleep in the margin of a book.',
  'I’d like another ordinary Thursday with you.',
  'The moon has an attic because we needed somewhere to put the music.',
  'Found again. Ding.',
];
let next = 0;
function unfold() {
  const key = 'home.firefly.next';
  try { next = Number(localStorage.getItem(key) ?? next) >>> 0; } catch { /* in-memory rotation */ }
  const note = notes[next % notes.length];
  next = (next + 1) % notes.length;
  try { localStorage.setItem(key, String(next)); } catch { /* storage disabled */ }
  return note;
}

function night() {
  const hour = new Date().getHours();
  return hour >= 18 || hour < 6;
}

export function Firefly() {
  const [dark, setDark] = useState(night);
  const [note, setNote] = useState('');
  const [resting, rest] = useState(false);
  const reduced = useReducedMotion();
  const light = useRef<HTMLButtonElement>(null);
  const paper = useRef<HTMLDialogElement>(null);
  const fold = () => {
    const page = paper.current;
    if (!page || page.dataset.folding) return;
    if (reduced || !page.animate) return page.close();
    page.dataset.folding = 'true';
    const animation = page.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1,.12)' },
      { transform: 'scale(.02)', opacity: 0 },
    ], { duration: 370, easing: 'ease-in', fill: 'forwards' });
    animation.onfinish = () => page.close();
  };
  useBackHandler(!!note, fold);

  useEffect(() => {
    const check = () => setDark(night());
    const timer = window.setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  useEffect(() => {
    if (note) paper.current?.showModal();
    if (!resting) return;
    const timer = window.setTimeout(() => rest(false), 35000);
    return () => clearTimeout(timer);
  }, [note, resting]);

  useEffect(() => {
    const button = light.current;
    if (!button || reduced || !button.animate) return;
    const home = button.parentElement!;
    let flight: Animation | undefined;
    let gleam: Animation | undefined;
    const fly = () => {
      flight?.cancel();
      gleam?.cancel();
      const w = home.clientWidth, h = home.clientHeight;
      const pip = home.querySelector<HTMLElement>('.perch-fox[data-place="home"]');
      // Pip's nose is (15,16) in a 2x sprite positioned inside the dock.
      const land = pip && !pip.dataset.running && Math.random() < .5;
      const point = (x: number, y: number) => ({
        transform: `translate(${x - 24}px,${y - 24}px)`, easing: 'ease-in-out',
      });
      const start = point(w * .22, h * .31);
      const end = land ? point(pip.parentElement!.offsetLeft + pip.offsetLeft + 30,
        pip.parentElement!.offsetTop + pip.offsetTop + 30) : point(w * .86, h * .44);
      flight = button.animate([
        { ...start, opacity: 0 }, { ...start, opacity: 1, offset: .06 },
        { ...point(w * .39, h * .25), offset: .25 },
        { ...point(w * .74, h * .36), offset: .49 },
        { ...point(w * .64, h * .42), offset: .64 },
        { ...end, offset: .88 }, { ...end, opacity: 1, offset: .96 },
        { ...end, opacity: 0 },
      ], { duration: 19000, fill: 'both' });
      // The button passes behind Pip; carry its glow on the moving sprite.
      if (land) gleam = pip.querySelector('.fox-nose')?.animate([
        { fill: '#451a2b' }, { fill: '#fffabe', offset: .25 },
        { fill: '#ffcf40', offset: .8 }, { fill: '#451a2b' },
      ], { delay: 16200, duration: 2800 });
      flight.onfinish = () => rest(true);
    };
    fly();
    window.addEventListener('resize', fly);
    return () => { flight?.cancel(); gleam?.cancel(); window.removeEventListener('resize', fly); };
  }, [dark, resting, reduced, note]);

  if (note) return <dialog className="firefly-paper" ref={paper} onClick={fold}
    onClose={() => { setNote(''); rest(true); }} aria-label="A little note from Ash">
    <button type="button" aria-label="Fold the note away">×</button>
    <p>{note}</p><span>— Ash</span>
  </dialog>;
  if (!dark || resting) return null;
  return <button className="home-firefly" type="button" ref={light}
    aria-label="Catch a firefly" onClick={() => setNote(unfold())}><i /></button>;
}
