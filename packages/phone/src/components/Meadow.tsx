import React, { useEffect, useRef, useState } from 'react';
import './meadow.css';

export default function Meadow({ back }: { back: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pad = useRef<HTMLDivElement>(null);
  const [state, set] = useState('Opening the garden gate…');
  const [stars, count] = useState(0);
  const [ash, switchTo] = useState(false);
  const active = useRef(false);
  const [hint, show] = useState(true);
  useEffect(() => {
    let closed = false,
      dispose: (() => void) | undefined;
    const fail = () => {
      if (!closed) set('The meadow needs WebGL 2. Try reopening it, or return to the sitting room.');
    };
    const el = canvas.current!;
    el.addEventListener('webglcontextlost', fail);
    import('./meadowWorld')
      .then(({ build }) => {
        if (closed) return;
        dispose = build(el, pad.current!, active, count, () => show(false));
        set('');
      })
      .catch(fail);
    return () => {
      closed = true;
      el.removeEventListener('webglcontextlost', fail);
      dispose?.();
    };
  }, []);
  return (
    <div className="meadow">
      <canvas ref={canvas} aria-label="Elsewhere meadow. Drag to look, use the circle to walk." />
      <div className="meadow-top">
        <button onClick={back}>‹ Sitting room</button>
        <span>✦ {stars} / 3</span>
      </div>
      {state ? (
        <p>{state}</p>
      ) : hint ? (
        <p>
          Drag the circle to walk. Push farther to run.
          <br />
          Swipe the view to look around.
        </p>
      ) : stars === 3 ? (
        <p>✦ All three stars found</p>
      ) : null}
      <div ref={pad} className="meadow-pad" aria-label="Movement joystick">
        <i />
      </div>
      <button
        className="meadow-swap"
        onClick={() => {
          active.current = !active.current;
          switchTo(active.current);
        }}
      >
        Play as {ash ? 'Jaclyn' : 'Ash'} ⇄
      </button>
    </div>
  );
}
