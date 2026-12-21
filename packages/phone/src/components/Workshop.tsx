import React, { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../bytelight/api';
import { roomBlocked, stairs, elevation, floorY } from '../lib/cottage';

// Private, version-pinned Home attachments. Verify both before executing code.
const packages = [
  [
    'a79c5524-d849-4c00-8d10-ab6dfa6601ba',
    '4c1f4576453d2100433c44594ae5ec95946ef5f890b03cd6d856bc9be02e0d97',
  ],
  [
    'd1ba955e-c164-44dd-b4d6-24f5c9caa829',
    '28a0413f9e7c943c33c390e41d53e537f90b0a4a6f3577f1e79ef912a8cd02b2',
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

function controls() {
  const people = [
    { x: 0, y: -0.42, z: 8 },
    { x: 1.45, y: -0.42, z: 8 },
  ];
  return {
    active: 0,
    yaw: 0,
    pitch: 0.18,
    h: 0,
    v: 0,
    distance: 0,
    step(dt: number) {
      const p = people[this.active],
        c = Math.cos(this.yaw),
        s = Math.sin(this.yaw);
      const speed = 2.15 * Math.min(0.05, dt);
      const move = (x: number, z: number) => {
        if (Math.abs(x) > 16 || Math.abs(z) > 15) return;
        const high = p.y > 0.24;
        if (roomBlocked(x - 3, z - 21, high)) return;
        const y = elevation(x - 3, z - 21, high, floorY - 0.42) - floorY;
        if (Math.abs(y - p.y) > 0.2 && (high || stairs(x - 3, z - 21))) return;
        Object.assign(p, { x, y, z });
      };
      move(p.x + (this.h * c + this.v * s) * speed, p.z);
      move(p.x, p.z + (this.v * c - this.h * s) * speed);
      return { ...p, active: this.active, pitch: this.pitch, yaw: this.yaw };
    },
  };
}
export default function Workshop({ back }: { back: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [stick] = useState(controls);
  const [ash, swap] = useState(false);
  const [message, status] = useState('Opening the Godot cottage…');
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
        canvasResizePolicy: 2,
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
          <button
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
