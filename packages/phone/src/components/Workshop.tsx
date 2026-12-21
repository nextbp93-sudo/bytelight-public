import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../bytelight/api';
import { controls } from '../lib/workshopWalk';
import type { MeadowProps } from './Meadow';
import { link } from '../lib/meadowLink';
import { Together } from '../lib/together';
import { decision } from '../lib/meadow';
// Private, version-pinned Home attachments. Verify both before executing code.
const packages = [
  [
    'a79c5524-d849-4c00-8d10-ab6dfa6601ba',
    '4c1f4576453d2100433c44594ae5ec95946ef5f890b03cd6d856bc9be02e0d97',
  ],
  [
    'fa29b93a-fd91-46c4-b584-d07de9bbf56f',
    'df42389731a1e60c4cb52e4a3a8252fbedb123c15315faeb0dcbdbc038bb042e',
  ],
];
async function download([id, digest]: string[], signal: AbortSignal) {
  const res = await apiFetch('/api/files/' + id, { signal });
  if (!res.ok) throw Error('Workshop unavailable');
  const data = await res.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
  if (hash !== digest) throw Error('Workshop package mismatch');
  return new Uint8Array(data);
}

export default function Workshop({
  back,
  connected,
  create,
  thread,
  read,
  send,
}: MeadowProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const bookmark = 'elsewhere.workshop.v1';
  const [stick] = useState(() => {
    const s = controls();
    try {
      s.restore(localStorage.getItem(bookmark) || '');
    } catch {}
    return s;
  });
  const [budget] = useState(() => new Together());
  const [together, join] = useState(false);
  const [left, count] = useState(0);
  const [chat, talk] = useState(false);
  const [draft, write] = useState('');
  useEffect(() => {
    const save = () => {
      try {
        localStorage.setItem(bookmark, stick.save());
      } catch {}
    };
    const timer = window.setInterval(save, 5000);
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => {
      save();
      clearInterval(timer);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', save);
    };
  }, [stick]);
  const [ash, swap] = useState(stick.active === 1);
  const [message, status] = useState('Opening the Godot cottage…');
  const [busy, setBusy] = useState(false);
  const [words, say] = useState('');
  const session = useRef<{
    token: string;
    close?: () => void;
    timer?: number;
  } | null>(null);
  const created = useRef<string | undefined>(undefined);
  function end(continueWalk = false) {
    const turn = session.current;
    session.current = null;
    clearTimeout(turn?.timer);
    turn?.close?.();
    if (!continueWalk) {
      budget.stop();
      join(false);
      stick.stop();
    }
    setBusy(false);
  }
  useEffect(() => {
    function pause(event: Event) {
      if (
        (document.hidden || event?.type === 'pagehide') &&
        (session.current || budget.left)
      ) {
        end();
        say('Visit paused. Invite Ash again when you’re back.');
      }
    }
    if (!connected && (session.current || budget.left)) {
      end();
      say('Visit disconnected.');
    }
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('pagehide', pause);
    return () => {
      window.removeEventListener('pagehide', pause);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [connected]);
  useEffect(() => () => end(), []);
  useEffect(() => {
    if (!together) return;
    stick.world.notice = (event) => budget.notice(event);
    const tick = () => {
      if (document.hidden || !connected) return;
      if (Date.now() >= budget.until) {
        end();
        say('Together ended.');
        return;
      }
      if (session.current || chat) return;
      const reason = budget.next(Date.now());
      count(budget.left);
      if (reason) void invite(reason);
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      stick.world.notice = undefined;
    };
  }, [together, connected, chat, thread]);
  async function invite(reason = 'One visit', text = '') {
    if (document.hidden || session.current || !connected || stick.active !== 0)
      return;
    const token = crypto.randomUUID();
    session.current = { token };
    const live = () => session.current?.token === token && !document.hidden;
    setBusy(true);
    if (!together || text || reason === 'Together Mode began')
      say(text ? 'Sent to Ash…' : 'Inviting Ash…');
    session.current.timer = window.setTimeout(() => {
      if (session.current?.token === token) {
        end();
        say('Visit timed out. Try inviting Ash again.');
      }
    }, 90000);
    try {
      const id = thread || created.current || (await create());
      if (!live()) return;
      created.current = id;
      const close = await link(id, token, stick.world, live, say);
      if (!live()) {
        close();
        return;
      }
      session.current!.close = close;
      send(
        id,
        '[Elsewhere meadow Together invitation · Godot Workshop. Use bytelight MCP elsewhere token ' +
          token +
          ' now. Start with look: a single live forward view from your eyes. Jaclyn wears peach and jeans. Choose your own movement: left/right rotate 90 degrees, step goes forward, meet follows Jaclyn, pond heads to the bank, stay stops. Look again after moving. Only describe what you see; say if no image. No star or touch here. Up to 10 sequential actions. One short reply ending [walk:' +
          token +
          ':stay] closes this turn. ' +
          reason +
          '.]' +
          (text ? ' Jaclyn says: ' + text : ''),
      );
      const poll = async () => {
        if (!live()) return;
        try {
          const rows = await read(id);
          if (!live()) return;
          const reply = rows.map((r) => decision(r, token)).find(Boolean);
          if (reply) {
            const keep =
              together && budget.left > 0 && Date.now() < budget.until;
            if (keep) budget.defer(Date.now());
            end(keep);
            say(reply.words || 'Visit finished.');
            return;
          }
        } catch {
          /* Retry a transient read until the visit expires. */
        }
        if (live()) window.setTimeout(poll, 1500);
      };
      window.setTimeout(poll, 1200);
    } catch {
      if (session.current?.token === token) {
        end();
        say('Could not invite Ash. Try again.');
      }
    }
  }
  useEffect(() => {
    const host = frame.current!,
      abort = new AbortController();
    let stop = () => {};
    const run = async () => {
      const [runtime, game] = await Promise.all(
        packages.map((pair) => download(pair, abort.signal)),
      );
      const { unzipSync } = await import('three/addons/libs/fflate.module.js');
      if (abort.signal.aborted) return;
      const files = { ...unzipSync(runtime), ...unzipSync(game) };
      const win = host.contentWindow as Window &
        typeof globalThis & {
          workshop: typeof stick;
          Engine: new (options: object) => {
            startGame: () => Promise<void>;
            forceQuit: () => void;
          };
        };
      const doc = win.document;
      doc.body.style.cssText = 'margin:0;overflow:hidden';
      const canvas = doc.createElement('canvas');
      canvas.id = 'game';
      canvas.style.cssText = 'display:block;width:100vw;height:100vh';
      doc.body.append(canvas);
      // Match the original meadow's mobile detail without the cost of 3x Retina.
      const resize = () => {
        const scale = Math.min(window.devicePixelRatio || 1, 1.45);
        const width = Math.round(host.clientWidth * scale),
          height = Math.round(host.clientHeight * scale);
        if (
          width &&
          height &&
          (canvas.width !== width || canvas.height !== height)
        ) {
          canvas.width = width;
          canvas.height = height;
        }
      };
      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(host);
      abort.signal.addEventListener('abort', () => observer.disconnect(), {
        once: true,
      });
      win.workshop = stick;
      win.fetch = async (url) => {
        const file = String(url);
        if (file !== 'game.wasm' && file !== 'game.pck') throw Error(file);
        const wasm = file.endsWith('.wasm');
        const bytes = files[wasm ? 'web/godot.wasm' : 'game.pck'];
        const response = new win.Response(bytes as Uint8Array<ArrayBuffer>, {
          headers: {
            'Content-Type': wasm
              ? 'application/wasm'
              : 'application/octet-stream',
            'Content-Length': String(bytes.length),
          },
        });
        delete files[wasm ? 'web/godot.wasm' : 'game.pck'];
        return response;
      };
      const script = doc.createElement('script');
      script.textContent = new TextDecoder().decode(files['web/godot.js']);
      doc.body.append(script);
      delete files['web/godot.js'];
      const engine = new win.Engine({
        canvas,
        executable: 'game',
        persistentPaths: [],
        focusCanvas: false,
        canvasResizePolicy: 0,
        onPrint: (line: string) => {
          if (line.includes('Cottage ready')) status('');
        },
      });
      stop = () => {
        try {
          engine.forceQuit();
        } catch {
          /* iframe already detached */
        }
      };
      await engine.startGame();
    };
    const fail = () =>
      status('Workshop couldn’t open here. Your meadow is safe.');
    const timer = setTimeout(
      () =>
        status((m) =>
          m ? 'Still loading. You can return to the meadow.' : '',
        ),
      45000,
    );
    run().catch((e) => {
      if (!abort.signal.aborted) {
        console.error(e);
        fail();
      }
    });
    const reset = () => {
      stick.h = stick.v = 0;
    };
    window.addEventListener('blur', reset);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('blur', reset);
      abort.abort();
      stop();
    };
  }, [stick]);
  const drag = useRef<{ id: number; x: number; y: number }>(null);
  const pad = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (!el.hasPointerCapture(e.pointerId)) return;
    const r = el.getBoundingClientRect(),
      x = e.clientX - r.left - r.width / 2,
      y = e.clientY - r.top - r.height / 2,
      k = Math.max(40, Math.hypot(x, y));
    stick.h = x / k;
    stick.v = y / k;
    el.querySelector('i')!.style.transform =
      'translate(' + stick.h * 36 + 'px,' + stick.v * 36 + 'px)';
  };
  return (
    <div className="meadow">
      <iframe
        title="Godot cottage"
        ref={frame}
        style={{
          width: '100%',
          height: '100%',
          border: 0,
          pointerEvents: 'none',
        }}
      />
      <div
        style={{ position: 'absolute', inset: 0, touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          stick.yaw -= (e.clientX - d.x) * 0.009;
          stick.pitch = Math.max(
            -0.48,
            Math.min(1.12, stick.pitch + (e.clientY - d.y) * 0.006),
          );
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      <div className="meadow-top">
        <button onClick={back}>‹ Meadow</button>
        {!ash && !message && (
          <button onClick={() => talk(!chat)}>{chat ? 'Close' : 'Talk'}</button>
        )}
        <span>
          <a
            style={{ pointerEvents: 'auto', color: 'inherit' }}
            target="_blank"
            rel="noreferrer"
            href="https://godotengine.org/license/"
          >
            Godot
          </a>{' '}
          · {ash ? 'Ash' : 'Jaclyn'}
        </span>
      </div>
      {message ? (
        <p
          style={{
            position: 'absolute',
            top: '40%',
            left: '50%',
            width: '80%',
          }}
        >
          {message}
        </p>
      ) : (
        <>
          <div
            className="meadow-pad"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pad(e);
            }}
            onPointerMove={pad}
            onLostPointerCapture={(e) => {
              stick.h = stick.v = 0;
              e.currentTarget.querySelector('i')!.style.transform = '';
            }}
          >
            <i />
          </div>
          {chat && !ash && (
            <form
              className="meadow-talk"
              onSubmit={(e) => {
                e.preventDefault();
                if (!connected || session.current || !draft.trim()) return;
                void invite('Conversation', draft.trim());
                write('');
                talk(false);
              }}
            >
              <input
                aria-label="Talk to Ash"
                placeholder="Say something…"
                autoFocus
                maxLength={600}
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
              <button disabled={!connected || busy || !draft.trim()}>
                {busy ? 'Wait…' : 'Send'}
              </button>
            </form>
          )}
          {words && (
            <p className="meadow-note" onClick={() => say('')}>
              {words}
            </p>
          )}
          {!ash && (!busy || together) && (
            <button
              className="meadow-invite"
              style={{ bottom: 'calc(env(safe-area-inset-bottom) + 134px)' }}
              disabled={!connected}
              onClick={() => {
                if (together) {
                  end();
                  say('');
                } else if (!session.current) {
                  budget.start(Date.now());
                  count(budget.left);
                  talk(false);
                  join(true);
                }
              }}
            >
              {together ? 'End walk · ' + left : 'Together ✦'}
            </button>
          )}
          {!ash && !together && (
            <button
              className="meadow-invite"
              disabled={!connected}
              onClick={() => {
                if (busy) {
                  end();
                  say('');
                } else void invite();
              }}
            >
              {busy ? 'End visit' : 'Invite Ash'}
            </button>
          )}
          <button
            disabled={busy || together || chat}
            className="meadow-swap"
            onClick={() => {
              stick.active = ash ? 0 : 1;
              swap(!ash);
            }}
          >
            Switch
          </button>
        </>
      )}
    </div>
  );
}
