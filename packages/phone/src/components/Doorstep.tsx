import { useEffect, useRef, useState } from 'react';
import { buildDoorstep } from './doorstepWorld';

export default function Doorstep({ back }: { back: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState('Mixing the paint…');
  useEffect(() => {
    const el = canvas.current!;
    let dispose: (() => void) | undefined;
    buildDoorstep(el)
      .then((close) => {
        dispose = close;
        setState('');
      })
      .catch(() => setState('The paint would not dry. Close the study and try again.'));
    return () => dispose?.();
  }, []);
  return (
    <div className="doorstep-study">
      <canvas ref={canvas} aria-label="The Doorstep watercolor style study. Drag to turn the view." />
      <button className="doorstep-back" onClick={back}>‹ Meadow</button>
      <span className="doorstep-title">The Doorstep · first wash</span>
      {state && <p>{state}</p>}
      {!state && <small>Drag to look · visual study, not live meadow</small>}
    </div>
  );
}
