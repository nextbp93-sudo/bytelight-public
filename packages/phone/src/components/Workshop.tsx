import React, { useEffect, useRef } from 'react';
import { apiFetch } from '../bytelight/api';
import { controls } from '../lib/workshopWalk';
import { joinWorkshopPack } from '../lib/workshopPack';
// Private, version-pinned Home attachments. Verify all before executing code.
const packages = [
  [
    'a79c5524-d849-4c00-8d10-ab6dfa6601ba',
    '4c1f4576453d2100433c44594ae5ec95946ef5f890b03cd6d856bc9be02e0d97',
  ],
  [
    '98606ff9-9e33-40df-84e3-0b392d7d4293',
    '4aa8fb5714353d1692c9d87b5214c901e41de559b909b03959408b57f801eb99',
  ],
  [
    'b21b8fd8-b18c-4551-afd1-c2bbdc8bc2e6',
    'd5d004cc26bf8d7306e561560001eacb9a8640b12ac5861c60bf54012f50fa73',
  ],
];
async function download([id, digest]: string[], signal: AbortSignal) {
  const res = await apiFetch('/api/files/' + id, { signal });
  if (!res.ok) throw Error('Elsewhere unavailable');
  const data = await res.arrayBuffer();
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', data)),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
  if (hash !== digest) throw Error('Elsewhere package mismatch');
  return new Uint8Array(data);
}

export default function GodotView({
  stick,
  status,
  move,
}: {
  stick: ReturnType<typeof controls>;
  status: React.Dispatch<React.SetStateAction<string>>;
  move: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const bookmark = 'elsewhere.workshop.v1';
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
  useEffect(() => {
    const host = frame.current!,
      abort = new AbortController();
    let stop = () => {};
    const run = async () => {
      const [runtime, ...parts] = await Promise.all(
        packages.map((pair) => download(pair, abort.signal)),
      );
      const { unzipSync } = await import('three/addons/libs/fflate.module.js');
      if (abort.signal.aborted) return;
      const files = unzipSync(runtime);
      files['game.pck'] = joinWorkshopPack(parts.map(part => unzipSync(part)['game.part']));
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
          if (line.includes('Cottage ready') && !abort.signal.aborted)
            status('');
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
      status('Elsewhere couldn’t open here. Your meadow is safe.');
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
  const drag = useRef<{ id: number; x: number; y: number; travel: number }>(
    null,
  );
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
    <>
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
          move();
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            travel: 0,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          d.travel += Math.hypot(e.clientX - d.x, e.clientY - d.y);
          stick.yaw -= (e.clientX - d.x) * 0.009;
          stick.pitch = Math.max(
            -0.48,
            Math.min(1.12, stick.pitch + (e.clientY - d.y) * 0.006),
          );
          d.x = e.clientX;
          d.y = e.clientY;
        }}
        onPointerUp={(e) => {
          const d = drag.current;
          if (
            !d ||
            d.id !== e.pointerId ||
            d.travel + Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8
          )
            return;
          const r = e.currentTarget.getBoundingClientRect();
          stick.tapX = (e.clientX - r.left) / r.width;
          stick.tapY = (e.clientY - r.top) / r.height;
        }}
        onLostPointerCapture={() => (drag.current = null)}
      />
      <div
        className="meadow-pad"
        onPointerDown={(e) => {
          move();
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
    </>
  );
}
