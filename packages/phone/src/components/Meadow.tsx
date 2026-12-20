import React, { useEffect, useRef, useState } from 'react';
import './meadow.css';
import { link } from '../lib/meadowLink';
import { apiFetch, sendUserMessageToThread } from '../bytelight';
import { Together } from '../lib/together';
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
  const unlink = useRef<(() => boolean) | null>(null);
  const events = useRef<string[]>([]);
  const budget = useRef(new Together());
  const session = useRef<WalkSession>({
    goal: 'stay',
    snapshot: '',
    revision: 0,
    events: events.current,
    notice: (event) => {
      events.current.push(event);
      if (events.current.length > 5) events.current.shift();
      budget.current.notice(event);
    },
  });
  const current = useRef(''),
    created = useRef(''),
    timer = useRef<number>(0);
  const [joining, wait] = useState(false),
    [note, say] = useState('');
  const [together, setTogether] = useState(false),
    [left, remain] = useState(0);
  const [draft, write] = useState(''),
    [chat, talk] = useState(false);
  const online = useRef(connected);
  online.current = connected;
  function cancel() {
    unlink.current?.();
    unlink.current = null;
    budget.current.stop();
    setTogether(false);
    current.current = '';
    clearTimeout(timer.current);
    session.current.turn = 0;
    session.current.goal = 'stay';
    session.current.revision++;
    wait(false);
    say('');
  }
  function allowed() {
    return online.current && !document.hidden && !active.current;
  }
  async function invite(event: string, text = '', look = false, auto = false) {
    if (!allowed() || current.current) return;
    const token = Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join('-');
    current.current = token;
    wait(true);
    show(false);
    say(look ? 'Sending Ash’s view…' : text ? 'You · ' + text : 'Waiting for Ash · keep walking…');
    try {
      const photo = look ? await session.current.look?.() : undefined;
      if (look && !photo) throw new Error('No view');
      if (current.current !== token) return;
      const id = thread || created.current || (await create());
      created.current = id;
      if (current.current !== token) return;
      if (!allowed()) {
        cancel();
        return;
      }
      budget.current.defer(Date.now());
      if (auto) {
        const close = await link(
          id,
          token,
          session.current,
          () => current.current === token && allowed(),
          say,
        );
        if (current.current !== token || !allowed()) {
          close();
          return;
        }
        unlink.current = close;
        send(
          id,
          '[Elsewhere Together. Automatic game event: ' +
            event +
            '. Use the bytelight MCP elsewhere tool with token ' +
            token +
            ' now. Look from your eyes. Find Jaclyn (purple coat) visually; turn left or right then look again if needed. Choose your own movement; meet follows her once spotted. Speak briefly about what you actually see. Max 10 sequential actions, finish promptly. If unavailable say so. End your reply with [walk:' +
            token +
            ':stay] which keeps any MCP movement.]',
        );
      } else if (photo) {
        const form = new FormData();
        form.append('file', photo, 'meadow.jpg');
        const res = await apiFetch('/api/files', { method: 'POST', body: form });
        if (!res.ok) throw new Error('Upload failed');
        const meta = await res.json();
        if (!meta?.fileId || !meta.url) throw new Error('No receipt');
        if (current.current !== token || !allowed()) return;
        sendUserMessageToThread(
          id,
          '[Elsewhere meadow · Look. The attached game image is from your own eyes, Ash. Briefly tell Jaclyn what you see in this frame only, or say if it did not arrive. Do not infer her location from previous updates. Choose stay, left or right (stop and turn 90 degrees), or meet (walk to Jaclyn). End with exactly [walk:' +
            token +
            ':stay] replacing stay with your choice.]',
          'text',
          { attachments: [meta] },
        );
        talk(false);
        say('View sent · waiting for Ash…');
      } else
        send(
          id,
          '[Elsewhere meadow · ' +
            event +
            '. ' +
            session.current.snapshot +
            '. Choose a goal: meet (keep walking with Jaclyn), pond (bank at 4,1), star (nearest remaining), stay (stop), or go:X,Z (integer coordinates inside radius 29 around 0,0, outside pond centered 4,-5 with radii 7,6). Answer briefly as Ash. End with exactly [walk:' +
            token +
            ':meet] replacing meet with your choice.]' +
            (text ? '\n' + text : ''),
        );
      if (text) {
        write('');
        talk(false);
      }
      const end = Date.now() + 90000;
      async function receive() {
        if (current.current !== token) return;
        if (!allowed() || Date.now() > end) {
          cancel();
          say('Walk paused. Tap Together to try again.');
          return;
        }
        try {
          const rows = await read(id);
          if (current.current !== token) return;
          const choice = rows.map((row) => decision(row, token)).find(Boolean);
          if (choice && allowed() && Date.now() <= end) {
            const moved = unlink.current?.();
            unlink.current = null;
            if (!moved) {
              session.current.goal = choice.goal;
              session.current.turn = choice.turn;
              session.current.point = choice.point;
              session.current.revision++;
            }
            budget.current.defer(Date.now());
            wait(false);
            current.current = '';
            say(
              moved
                ? choice.words || 'Ash'
                : (choice.words || 'Ash') +
                    ' · ' +
                    (choice.turn
                      ? choice.turn > 0
                        ? 'Turning left'
                        : 'Turning right'
                      : {
                          meet: 'Walking together',
                          pond: 'Pond',
                          star: 'Star hunt',
                          stay: 'Staying here',
                          go: 'Exploring',
                        }[choice.goal]),
            );
            return;
          }
        } catch {
          /* retry until deadline */
        }
        if (current.current !== token) return;
        timer.current = window.setTimeout(receive, 3500);
      }
      timer.current = window.setTimeout(receive, 1800);
    } catch {
      if (current.current === token) {
        cancel();
        say(look ? 'Could not send the view. Try again.' : 'Could not send the invitation.');
      }
    }
  }
  function pulse() {
    if (!allowed() || current.current || !session.current.snapshot || chat) return;
    const reason = budget.current.next(Date.now());
    remain(budget.current.left);
    if (reason) void invite(reason, '', false, true);
  }
  function toggle() {
    if (together) {
      cancel();
      return;
    }
    if (!allowed() || current.current) return;
    budget.current.start(Date.now());
    remain(6);
    setTogether(true);
    show(false);
    pulse();
  }
  useEffect(() => {
    if (!together) return;
    const interval = window.setInterval(() => {
      if (Date.now() >= budget.current.until && !current.current) {
        cancel();
        say('Together session ended.');
        return;
      }
      pulse();
    }, 1000);
    return () => clearInterval(interval);
  }, [together, chat, thread, connected]);
  useEffect(() => {
    if (!connected) cancel();
    function pause() {
      if (document.hidden) cancel();
    }
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [connected]);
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
      if (!closed) cancel();
      if (!closed) set('The meadow needs WebGL 2. Try reopening it, or return to Rooms.');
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
      unlink.current?.();
      unlink.current = null;
      budget.current.stop();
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
        <button onClick={back}>‹ Rooms</button>
        {!ash && !state && <button onClick={() => talk(!chat)}>{chat ? 'Close' : 'Talk'}</button>}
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
          Swipe to look. Together lets Ash look and move · up to 6 turns in 10 minutes.
        </p>
      ) : stars === 3 ? (
        <p>✦ All three stars found</p>
      ) : null}
      {!ash && !state && (
        <button className="meadow-invite" disabled={!together && (!connected || joining)} onClick={toggle}>
          {together ? 'Stop · ' + left + ' left' : 'Together ✦'}
        </button>
      )}
      {!ash && chat && !state && (
        <form
          className="meadow-talk"
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim() && !current.current) void invite('Jaclyn speaks', draft.trim());
          }}
        >
          <input
            autoFocus
            aria-label="Talk to Ash"
            value={draft}
            placeholder="Say something…"
            maxLength={600}
            onChange={(e) => write(e.target.value)}
          />
          <button disabled={!connected || joining || !draft.trim()}>{joining ? 'Waiting…' : 'Send'}</button>
        </form>
      )}
      {!ash && !state && !chat && (
        <button
          className="meadow-invite meadow-look"
          disabled={!connected || joining}
          aria-label="Send Ash a picture from his meadow viewpoint"
          onClick={() => void invite('Look', '', true)}
        >
          Look ✧
        </button>
      )}
      <div ref={pad} className="meadow-pad" aria-label="Movement joystick">
        <i />
      </div>
      <button
        className="meadow-swap"
        onClick={() => {
          cancel();
          talk(false);
          active.current = !active.current;
          switchTo(active.current);
        }}
      >
        Play as {ash ? 'Jaclyn' : 'Ash'} ⇄
      </button>
    </div>
  );
}
