import { createPortal } from 'react-dom';
import React, { useEffect, useRef, useState } from 'react';
import { TreePine } from 'lucide-react';
import { apiFetch } from '../bytelight';
import { useBackHandler } from '../lib/use-back-handler';
import { paintFir } from './fir';
import './yule-tree.css';

type Spot = { x: number; y: number };
type Charm = {
  id: string;
  year: number;
  name: string;
  maker: string;
  story: string;
  art: string;
  places: Record<number, Spot>;
};
const prefix = 'phone.yule.charm.';
const symbols = ['🦊', '🥄', '🦒', '🌙', '🍄', '🔔', '❄️', '🕯️', '🧡'];
function chicago() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: 'numeric',
    hour: 'numeric',
    hourCycle: 'h23',
  }).formatToParts();
  const part = (key: string) => Number(parts.find((p) => p.type === key)?.value);
  return {
    year: part('year') - Number(part('month') === 1),
    month: part('month'),
    night: part('hour') >= 18 || part('hour') < 6,
  };
}

export function TreeDoor({ seasonal = false }: { seasonal?: boolean }) {
  const [open, set] = useState(false);
  if (seasonal && ![12, 1].includes(chicago().month) && !open) return null;
  return (
    <>
      <button
        aria-label="Our Christmas tree"
        onClick={() => set(true)}
        className="p-2 rounded-full text-[#f7d595] bg-black/30"
      >
        <TreePine size={21} />
      </button>
      {open && createPortal(<Tree close={() => set(false)} />, document.body)}
    </>
  );
}

async function collection(): Promise<Charm[]> {
  const res = await apiFetch('/api/settings');
  if (!res.ok) throw Error();
  const { config } = await res.json();
  return Object.keys(config)
    .filter((k) => k.startsWith(prefix))
    .map((k) => {
      const o = JSON.parse(config[k]);
      if (prefix + o.id !== k || !o.places || typeof o.art !== 'string') throw Error();
      return o;
    });
}

function Art({ art }: { art: string }) {
  return art.startsWith('data:image/') ? <img draggable={false} src={art} alt="" /> : <span>{art}</span>;
}

function Tree({ close }: { close: () => void }) {
  const [{ year: now, night }] = useState(chicago);
  const [year, season] = useState(now);
  const [items, set] = useState<Charm[]>([]);
  const [panel, show] = useState<'box' | 'make' | 'story' | null>(null);
  const [selected, pick] = useState<Charm>();
  const [busy, wait] = useState(true);
  const [error, warn] = useState('');
  const [ready, loaded] = useState(false);
  const [art, choose] = useState(symbols[0]);
  const [reading, read] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<{ item: Charm; x: number; y: number } | undefined>(undefined);
  function back() {
    if (busy || reading) return;
    if (panel) {
      show(null);
      pick(undefined);
    } else if (selected) pick(undefined);
    else close();
  }
  useBackHandler(true, back);
  useEffect(() => {
    dialog.current!.showModal();
    paintFir(canvas.current!, night);
    collection()
      .then((list) => {
        set(list);
        loaded(true);
      })
      .catch(() => warn('Could not open the box. Close and try again.'))
      .finally(() => wait(false));
  }, [night]);
  async function save(item: Charm) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      const list = await collection();
      const old = list.find((o) => o.id === item.id);
      const local = items.find((o) => o.id === item.id);
      if (JSON.stringify(old) !== JSON.stringify(local)) {
        warn('This ornament changed elsewhere. Reopen the tree first.');
        return;
      }
      const res = await apiFetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: prefix + item.id, value: JSON.stringify(item) }),
      });
      if (!res.ok) throw Error();
      set([...list.filter((o) => o.id !== item.id), item]);
      pick(item.places[year] || panel === 'story' ? undefined : item);
      show(null);
    } catch {
      warn('Not saved. Check your connection and try again.');
    } finally {
      wait(false);
    }
  }
  function hang(item: Charm, x: number, y: number) {
    if (year !== now) return;
    const places = { ...item.places };
    const width = 8 + y * 0.36;
    places[year] = { x: Math.min(50 + width, Math.max(50 - width, x)), y: Math.min(85, Math.max(18, y)) };
    save({ ...item, places });
  }
  async function photo(file: File) {
    read(true);
    warn('');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      const scale = Math.min(1, 256 / Math.max(img.width, img.height));
      c.width = Math.max(1, img.width * scale);
      c.height = Math.max(1, img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      choose(c.toDataURL('image/webp', 0.88));
    } catch {
      warn('Try a PNG or JPEG instead.');
    } finally {
      URL.revokeObjectURL(url);
      read(false);
    }
  }
  const years = Array.from(new Set([now, ...items.flatMap((o) => Object.keys(o.places).map(Number))])).sort(
    (a, b) => b - a,
  );
  return (
    <dialog
      ref={dialog}
      className="yule-tree"
      aria-label="Our Christmas tree"
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
    >
      <header>
        <button onClick={back} disabled={busy || reading}>
          {panel || selected ? 'Back' : 'Close'}
        </button>
        <strong>Our Yule Tree</strong>
        <select
          aria-label="Christmas year"
          disabled={busy}
          value={year}
          onChange={(e) => {
            season(+e.target.value);
            pick(undefined);
          }}
        >
          {years.map((y) => (
            <option key={y}>{y}</option>
          ))}
        </select>
      </header>
      <div
        className="yt-scene"
        ref={stage}
        onClick={(e) => {
          if (!selected || busy) return;
          const b = e.currentTarget.getBoundingClientRect();
          hang(selected, (100 * (e.clientX - b.left)) / b.width, (100 * (e.clientY - b.top)) / b.height);
        }}
      >
        <canvas width="1080" height="1380" ref={canvas} />
        {Array.from({ length: 14 }, (_, i) => (
          <i
            key={i}
            style={{
              top: 24 + ((i * 17) % 60) + '%',
              left: 35 + ((i * 13) % 33) + '%',
              animationDelay: -i * 0.73 + 's',
            }}
          >
            ✦
          </i>
        ))}
        {items.map((item) => {
          const p = item.places[year];
          if (!p) return null;
          return (
            <button
              className="yt-charm"
              aria-label={item.name}
              disabled={busy}
              key={item.id}
              style={{ left: p.x + '%', top: p.y + '%' }}
              onPointerDown={(e) => {
                if (year !== now || !e.isPrimary) return;
                drag.current = { item, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (d?.item !== item) return;
                e.currentTarget.style.translate = e.clientX - d.x + 'px ' + (e.clientY - d.y) + 'px';
              }}
              onPointerCancel={(e) => {
                drag.current = undefined;
                e.currentTarget.style.translate = '';
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = undefined;
                e.currentTarget.style.translate = '';
                if (d?.item !== item || Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
                const b = stage.current!.getBoundingClientRect();
                hang(
                  item,
                  p.x + (100 * (e.clientX - d.x)) / b.width,
                  p.y + (100 * (e.clientY - d.y)) / b.height,
                );
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!busy) {
                  pick(item);
                  show('story');
                }
              }}
            >
              <Art art={item.art} />
            </button>
          );
        })}
      </div>
      <footer>
        {busy ? (
          'Opening the box…'
        ) : year !== now ? (
          'Christmas past · tap a keepsake'
        ) : selected ? (
          <button onClick={() => hang(selected, 50, 54)}>
            Tap a branch for {selected.name} · or hang centrally
          </button>
        ) : (
          <button className="yt-box" disabled={!ready} onClick={() => show('box')}>
            ✧　Ornament box　✧
          </button>
        )}
      </footer>
      {panel && (
        <section>
          <button className="yt-back" disabled={busy || reading} onClick={back}>
            Back
          </button>
          {panel === 'box' && (
            <>
              <h2>Our ornament box</h2>
              <button
                onClick={() => {
                  choose(symbols[0]);
                  show('make');
                }}
              >
                ＋ Make an ornament
              </button>
              <p>Choose a keepsake, then tap a branch.</p>
              {items.map((o) => (
                <button
                  key={o.id}
                  onClick={() => {
                    pick(o);
                    if (o.places[year]) show('story');
                    else show(null);
                  }}
                >
                  <Art art={o.art} /> {o.name} · {o.year}
                  {o.places[year] ? ' ✓' : ''}
                </button>
              ))}
            </>
          )}
          {panel === 'make' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                save({
                  id: crypto.randomUUID(),
                  year,
                  name: String(data.get('name')).trim(),
                  story: String(data.get('story')),
                  maker: String(data.get('maker')),
                  art,
                  places: {},
                });
              }}
            >
              <h2>A new keepsake</h2>
              <Art art={art} />
              <div>
                {symbols.map((s) => (
                  <button type="button" key={s} disabled={reading} onClick={() => choose(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <label>
                Or use your own artwork
                <input
                  type="file"
                  accept="image/*"
                  disabled={reading || busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) photo(f);
                  }}
                />
              </label>
              <input
                name="name"
                aria-label="Name"
                required
                pattern=".*\S.*"
                maxLength={48}
                placeholder="Name your ornament"
              />
              <input name="maker" aria-label="Made by" maxLength={60} placeholder="Made by" />
              <textarea
                name="story"
                aria-label="Story"
                maxLength={2000}
                placeholder="The story on the back…"
              />
              <button disabled={busy || reading}>
                {reading ? 'Preparing…' : busy ? 'Saving…' : 'Save & choose a branch'}
              </button>
            </form>
          )}
          {panel === 'story' && selected && (
            <>
              <Art art={selected.art} />
              <h2>{selected.name}</h2>
              <p>
                {selected.year} · {selected.maker || 'Mythic House'}
              </p>
              <p>{selected.story}</p>
              {year === now && (
                <>
                  <button disabled={busy} onClick={() => show(null)}>
                    Move to another branch
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => {
                      const places = { ...selected.places };
                      delete places[year];
                      save({ ...selected, places });
                    }}
                  >
                    Return to box
                  </button>
                </>
              )}
            </>
          )}
        </section>
      )}
      {error && (
        <aside role="alert" onClick={() => warn('')}>
          {error}
        </aside>
      )}
    </dialog>
  );
}
