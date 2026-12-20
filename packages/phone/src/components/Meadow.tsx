import React, { useEffect, useRef, useState } from 'react';
import './meadow.css';
import { decision, type WalkSession } from '../lib/meadow';
import type { Message } from '../bytelight/protocol';

export default function Meadow({
  back,
  connected,
  thread,
  create,
  send,
  read,
}: {
  back: () => void;
  connected: boolean;
  thread?: string;
  create: () => Promise<string>;
  send: (id: string, text: string) => void;
  read: (id: string) => Promise<Message[]>;
}) {
  const session = useRef<WalkSession>({ goal: 'stay', snapshot: '', revision: 0 });
  const current = useRef(''),
    created = useRef(''),
    timer = useRef<number>(0);
  const [joining, wait] = useState(false),
    [note, say] = useState('');
  function cancel() {
    current.current = '';
    clearTimeout(timer.current);
    session.current.goal = 'stay';
    session.current.revision++;
    wait(false);
    say('');
  }
  async function invite() {
    if (!connected || current.current || active.current) return;
    const token = Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('-');
    current.current = token;
    wait(true);
    show(false);
    say('Waiting for Ash · keep walking…');
    try {
      const id = thread || created.current || (await create());
      created.current = id;
      if (current.current !== token) return;
      send(
        id,
        '[Elsewhere meadow · one shared game move. ' +
          session.current.snapshot +
          '. Pond bank (4,1). Choose one goal: meet (walk alongside Jaclyn), pond (go to the bank), star (collect nearest remaining star), stay (stay put). Reply briefly as Ash, ending with exactly [walk:' +
          token +
          ':meet] replacing meet with your choice.]',
      );
      const end = Date.now() + 90000;
      async function receive() {
        if (current.current !== token) return;
        try {
          const rows = await read(id);
          if (current.current !== token) return;
          const choice = rows.map((row) => decision(row, token)).find(Boolean);
          if (choice) {
            session.current.goal = choice.goal;
            session.current.revision++;
            wait(false);
            current.current = '';
            say(
              (choice.words || 'Ash') +
                ' · ' +
                { meet: 'Walking together', pond: 'Pond', star: 'Star hunt', stay: 'Staying here' }[
                  choice.goal
                ],
            );
            return;
          }
        } catch {
          /* retry until deadline */
        }
        if (current.current !== token) return;
        if (Date.now() > end) {
          cancel();
          say('No move arrived. Try again.');
          return;
        }
        timer.current = window.setTimeout(receive, 3500);
      }
      timer.current = window.setTimeout(receive, 1800);
    } catch {
      if (current.current === token) {
        cancel();
        say('Could not send the invitation.');
      }
    }
  }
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
        dispose = build(el, pad.current!, active, count, () => show(false), session.current);
        set('');
      })
      .catch(fail);
    return () => {
      closed = true;
      current.current = '';
      clearTimeout(timer.current);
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
      ) : note ? (
        <p className="meadow-note" onClick={() => say('')}>
          {note}
        </p>
      ) : hint ? (
        <p>
          Drag the circle to walk. Push farther to run.
          <br />
          Swipe the view to look around.
        </p>
      ) : stars === 3 ? (
        <p>✦ All three stars found</p>
      ) : null}
      {!ash && !state && (
        <button
          className="meadow-invite"
          disabled={!connected && !joining}
          onClick={joining ? cancel : invite}
        >
          {joining ? 'Cancel wait' : 'Walk together ✦'}
        </button>
      )}
      <div ref={pad} className="meadow-pad" aria-label="Movement joystick">
        <i />
      </div>
      <button
        className="meadow-swap"
        onClick={() => {
          cancel();
          active.current = !active.current;
          switchTo(active.current);
        }}
      >
        Play as {ash ? 'Jaclyn' : 'Ash'} ⇄
      </button>
    </div>
  );
}
