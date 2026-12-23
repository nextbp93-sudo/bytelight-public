import React, { useEffect, useState } from 'react';
import { apiFetch } from '../bytelight/api';
import { controls } from '../lib/workshopWalk';

type Stick = ReturnType<typeof controls>;
const bookmark = 'elsewhere.workshop.v1';
const receipt = bookmark + '.key';
async function send(body: object) {
  const res = await apiFetch('/api/elsewhere/key', {
    method: 'POST',
    keepalive: true,
    signal: AbortSignal.timeout(10000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (res.status === 409) return null;
  if (!res.ok) throw Error('Cottage unavailable');
  return res.json();
}
export default function CottageDoor({
  children,
  back,
  classic,
}: {
  children: (s: Stick) => React.ReactNode;
  back: () => void;
  classic: () => void;
}) {
  const [stick, enter] = useState<Stick>();
  const [error, fail] = useState('');
  const [warning, warn] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    async function open() {
      const s = controls();
      let previous,
        seq = 0;
      try {
        const raw = localStorage.getItem(bookmark);
        if (raw) {
          s.restore(raw);
          if (!localStorage.getItem(bookmark + '.original'))
            localStorage.setItem(bookmark + '.original', raw);
        }
        const info = JSON.parse(localStorage.getItem(receipt) || '{}');
        if (raw === info.raw) {
          previous = info.version;
          seq = info.seq;
        }
      } catch {}
      const result = await send({
        op: 'open',
        save: JSON.parse(s.save()),
        previous,
        seq,
      });
      if (disposed) return;
      if (!result?.version || !result.save) throw Error('Missing save');
      s.restore(JSON.stringify(result.save));
      const version = result.version;
      seq = 0;
      let lost = false,
        ack = 0;
      function save(close = false) {
        if (lost) return;
        const raw = s.save(),
          n = ++seq;
        try {
          const current = JSON.parse(localStorage.getItem(receipt) || '{}');
          if (
            !current.version ||
            current.version === version ||
            current.version === previous
          ) {
            localStorage.setItem(bookmark, raw);
            localStorage.setItem(
              receipt,
              JSON.stringify({ version, seq: n, raw }),
            );
          }
        } catch {}
        send({
          op: close ? 'close' : 'save',
          save: JSON.parse(raw),
          seq: n,
          version,
        })
          .then((response) => {
            if (disposed || lost || n < ack) return;
            if (!response) {
              if (n < seq) return;
              lost = true;
              try {
                localStorage.setItem(bookmark + '.conflict', s.save());
              } catch {}
              fail(
                'A newer visit took over. Reopen to see the shared cottage.',
              );
              return;
            }
            ack = n;
            warn('');
          })
          .catch(() => {
            if (!disposed && n > ack) warn('Shared save paused. Retrying…');
          });
      }
      const visibility = () => save(document.hidden);
      const hide = () => save(true);
      const timer = setInterval(() => {
        if (!document.hidden) save();
      }, 5000);
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pagehide', hide);
      cleanup = () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('pagehide', hide);
        hide();
      };
      enter(s);
    }
    const start = setTimeout(
      () =>
        open().catch(() => {
          if (!disposed)
            fail('Couldn’t open our shared save. Your local copy is safe.');
        }),
      0,
    );
    return () => {
      disposed = true;
      clearTimeout(start);
      cleanup();
    };
  }, [attempt]);
  if (stick && !error)
    return (
      <>
        {children(stick)}
        {warning && (
          <div
            style={{
              position: 'absolute',
              top: '25%',
              left: '10%',
              zIndex: 46,
              color: 'white',
              background: '#392134',
            }}
          >
            {warning}
          </div>
        )}
      </>
    );
  return (
    <div className="meadow">
      <div className="meadow-top">
        <button onClick={back}>‹ Rooms</button>
        {error && (
          <button
            onClick={() => {
              enter(undefined);
              fail('');
              warn('');
              retry(attempt + 1);
            }}
          >
            Reopen
          </button>
        )}
        <button onClick={classic}>Classic meadow</button>
      </div>
      <p>{error || 'Unlocking the cottage…'}</p>
    </div>
  );
}
