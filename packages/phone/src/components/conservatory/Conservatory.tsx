import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, Flower2, Fish, Mail, Lamp, Orbit, X, Sun, Moon, Clock3 } from 'lucide-react';
import { useBackHandler } from '../../lib/use-back-handler';
import { moon } from '../../lib/starlight';
import { PerchFox } from '../PerchFox';
import { Pond, colors } from './Pond';
import { Art, Planting } from './GardenPages';
import { Shelf } from './Shelf';
import { useGarden } from './useGarden';
import { sky, lights, crimes, nicknames } from './garden';
import './glass.css';

const doors = [
  ['Garden', Flower2, 'The flower garden'],
  ['Shelf', Orbit, 'Under glass'],
  ['Pond', Fish, 'The koi pond'],
  ['Bench', Mail, 'On the bench'],
  ['Lights', Lamp, 'The firefly jar'],
  ['Almanac', BookOpen, 'Under this moon'],
] as const;
type Door = (typeof doors)[number][0];
function hat() {
  try {
    const a = JSON.parse(localStorage.getItem('mythic.pip.stash.v1') || '{}').accessory;
    return typeof a === 'string' ? a : 'berry';
  } catch {
    return 'berry';
  }
}
function FishNames({ garden }: { garden: ReturnType<typeof useGarden> }) {
  const [names, edit] = useState(garden.book.names);
  const [saved, setSaved] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const cleaned = names.map((v, i) => v.trim() || nicknames[i]);
        if (await garden.update((b) => ({ ...b, names: cleaned }))) {
          edit(cleaned);
          setSaved(true);
        }
      }}
    >
      <p>Tap the water to call the koi. On the third feeding, look for a little gift.</p>
      {names.map((n, i) => (
        <label className="cg-name" key={i}>
          <Fish size={27} color={colors[i]} />
          <input
            aria-label={['Orange', 'Pearl', 'Midnight', 'Golden'][i] + ' koi'}
            maxLength={22}
            value={n}
            onChange={(e) => {
              setSaved(false);
              edit(names.map((v, j) => (j === i ? e.target.value : v)));
            }}
          />
        </label>
      ))}
      <button className="cg-btn gold" disabled={garden.busy}>
        {saved ? 'Names saved' : 'Save names'}
      </button>
      {garden.book.finds > 0 && (
        <small>✦ The koi brought you a glasshouse snow globe. Find it on the shelf.</small>
      )}
    </form>
  );
}

export default function Conservatory({ onClose }: { onClose: () => void }) {
  const garden = useGarden();
  const { book, notes, update, busy, error, refresh } = garden;
  const [now, tick] = useState(() => new Date());
  const [lighting, setLighting] = useState<'auto' | 'sun' | 'night'>('auto');
  const [door, open] = useState<Door | null>(null);
  const [toast, say] = useState('');
  const [wish, write] = useState('');
  const [spark, glow] = useState('');
  const [feeds, count] = useState(0);
  const [accessory] = useState(hat);
  const modal = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  const phase = moon(now),
    season = sky(now);
  const day = lighting === 'auto' ? season.day : lighting === 'sun' ? 1 : 0;
  const dark = day < 0.5;
  const flowers = notes.filter((n) => n.flower >= 0);
  const packed = book.bugs === lights.length;
  function tell(text: string) {
    window.clearTimeout(timer.current);
    say(text);
    timer.current = window.setTimeout(() => say(''), 3600);
  }
  function enter(d: Door | null) {
    if (d === 'Garden' || d === 'Bench') void refresh();
    say('');
    open(d);
  }
  useEffect(() => {
    const t = window.setInterval(() => tick(new Date()), 60000);
    return () => {
      window.clearInterval(t);
      window.clearTimeout(timer.current);
    };
  }, []);
  useEffect(() => {
    const d = modal.current;
    if (door && d) {
      d.showModal();
      return () => d.close();
    }
  }, [door]);
  useBackHandler(!!door, () => enter(null));
  async function catchLight() {
    if (busy || packed) return;
    if (await update((b) => ({ ...b, bugs: Math.min(lights.length, b.bugs + 1) }))) {
      const words = lights[book.bugs];
      glow(words);
      if (door !== 'Lights') tell(words);
    }
  }
  async function feed() {
    if (busy) return;
    const n = feeds + 1;
    count(n);
    if (n % 3 === 0 && !book.finds) {
      if (await update((b) => ({ ...b, finds: 1 }))) tell('A glasshouse globe! The koi left it on your shelf.');
    } else tell(book.names[(n - 1) % 4] + (n % 2 ? ' came for a crumb.' : ' is making little whirlpools.'));
  }
  async function mishap() {
    if (busy) return;
    if (await update((b) => ({ ...b, heists: b.heists + 1 })))
      tell(crimes[book.heists % crimes.length] + (!book.heists ? ' Check the shelf.' : ''));
  }
  const status = (
    <>
      {error && (
        <button className="cg-error" onClick={refresh}>
          {error}
        </button>
      )}
      {toast && (
        <div className="cg-toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
  const title = doors.find((d) => d[0] === door)?.[2];
  return (
    <section className="cg-root" aria-label="The Conservatory">
      <div className={'cg-frame ' + (dark ? 'evening' : 'morning')} data-season={season.season}>
        <div className="cg-dawn" style={{ opacity: day }} />
        <div className="cg-weather" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => (
            <i
              key={i}
              style={{
                left: ((17 * i + 7) % 99) + '%',
                animationDelay: -i * 2.7 + 's',
                animationDuration: 9 + (i % 7) + 's',
              }}
            />
          ))}
        </div>
        <header className="cg-head">
          <button aria-label="Back to Rooms" onClick={onClose}>
            <ChevronLeft />
          </button>
          <div>
            <small>
              {season.season} ✧ {lighting === 'auto' ? season.period : dark ? 'Night' : 'Day'}
            </small>
            <h1>Conservatory</h1>
          </div>
          <button
            aria-label="Change light"
            onClick={() => {
              const next =
                lighting === 'auto'
                  ? dark
                    ? 'sun'
                    : 'night'
                  : lighting === (season.dark ? 'sun' : 'night')
                    ? season.dark
                      ? 'night'
                      : 'sun'
                    : 'auto';
              setLighting(next);
              tell(
                next === 'auto'
                  ? 'Following the house clock.'
                  : next === 'sun'
                    ? 'Sunlight · Tap again to change the light.'
                    : 'Nightfall · Tap again to change the light.',
              );
            }}
          >
            {lighting === 'auto' ? <Clock3 /> : dark ? <Moon /> : <Sun />}
          </button>
        </header>
        <button className="cg-pearl" aria-label={phase.name + ' · Open almanac'} onClick={() => enter('Almanac')}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <radialGradient id="cg-pearl">
                <stop stopColor="#fffdeb" />
                <stop offset="1" stopColor="#ebba97" />
              </radialGradient>
            </defs>
            <circle cx="50" cy="50" r="45" fill="#292039" />
            <path d={phase.path} fill="url(#cg-pearl)" />
            <circle cx="50" cy="50" r="45" stroke="#fff3d799" strokeWidth=".8" fill="none" />
          </svg>
        </button>
        {(['Shelf', 'Garden', 'Bench'] as const).map((d) => (
          <button key={d} className={'cg-spot cg-' + d} onClick={() => enter(d)} aria-label={'Open ' + d}>
            <span>✦</span>
          </button>
        ))}
        {flowers.slice(0, 6).map((flower, i) => (
          <button
            key={flower.id}
            className="cg-planted"
            aria-label="Visit planted flower"
            onClick={() => enter('Garden')}
            style={{
              left: [2, 87, 9, 79, 1, 88][i] + '%',
              top: [53, 54, 48, 55, 46, 44][i] + '%',
              transform: 'rotate(' + (i % 2 ? 10 : -10) + 'deg)',
            }}
          >
            <Art n={6 + flower.flower} />
          </button>
        ))}
        <Pond paused={!!door} feed={feed} />
        <div className="cg-pip" onClick={mishap}>
          <PerchFox place="home" accessory={accessory} />
        </div>
        {dark &&
          !packed &&
          [
            [29, 31],
            [67, 38],
            [39, 49],
            [90, 24],
            [9, 27],
            [59, 54],
          ]
            .slice(book.bugs, book.bugs + 3)
            .map(([x, y], i) => (
              <button
                className="cg-bug"
                key={i + book.bugs}
                aria-label="Catch a firefly"
                disabled={busy}
                style={{ left: x + '%', top: y + '%', animationDelay: -i * 1.6 + 's' }}
                onClick={catchLight}
              >
                <i />
              </button>
            ))}
        {!door && status}
        <nav className="cg-dock" aria-label="Conservatory">
          {doors.slice(0, 5).map(([name, Icon]) => (
            <button key={name} onClick={() => enter(name)}>
              <Icon size={21} strokeWidth={1.5} />
              {name}
            </button>
          ))}
        </nav>
        {door && (
          <dialog
            key={door}
            ref={modal}
            className="cg-dialog"
            aria-label={title}
            onCancel={(e) => {
              e.preventDefault();
              enter(null);
            }}
            onClick={(e) => {
              if (e.target === e.currentTarget) enter(null);
            }}
          >
            <div className="cg-paper">
              <header>
                <h2>{title}</h2>
                <button onClick={() => enter(null)} aria-label="Close">
                  <X size={18} />
                </button>
              </header>
              {status}
              {door === 'Pond' && (garden.ready ? <FishNames garden={garden} /> : 'Looking for the koi…')}
              {door === 'Shelf' && <Shelf garden={garden} />}
              {(door === 'Garden' || door === 'Bench') && (
                <Planting garden={garden} bench={door === 'Bench'} done={tell} />
              )}
              {door === 'Lights' && (
                <>
                  <div className="cg-jar" aria-label={book.bugs + ' fireflies'}>
                    {Array.from({ length: book.bugs }, (_, i) => (
                      <button
                        key={i}
                        aria-label={'Read light ' + (i + 1)}
                        onClick={() => glow(lights[i])}
                        style={{ left: [8, 51, 23, 47, 4, 56][i] + '%', top: [7, 31, 54, 1, 32, 61][i] + '%' }}
                      >
                        <i />
                      </button>
                    ))}
                  </div>
                  <small>
                    {book.bugs} of {lights.length} fireflies
                  </small>
                  <p className="cg-verse">
                    {spark ||
                      (book.bugs
                        ? lights[book.bugs - 1]
                        : 'Touch a wandering gold light after dark. Each one carries a little message.')}
                  </p>
                  {!dark && !packed && (
                    <button
                      className="cg-btn"
                      onClick={() => {
                        setLighting('night');
                        enter(null);
                      }}
                    >
                      Wait for nightfall
                    </button>
                  )}
                  {dark && !packed && (
                    <button className="cg-btn" disabled={busy} onClick={catchLight}>
                      Call a firefly
                    </button>
                  )}
                  {book.bugs > 0 && (
                    <button
                      className="cg-btn"
                      disabled={busy}
                      onClick={async () => {
                        if (await update((b) => ({ ...b, bugs: 0, foundFalls: true }))) {
                          glow('');
                          tell('Back under the stars.');
                        }
                      }}
                    >
                      Set them free
                    </button>
                  )}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!wish.trim()) return;
                      if (await update((b) => ({ ...b, wishes: [wish.trim(), ...b.wishes].slice(0, 20) })))
                        write('');
                    }}
                  >
                    <label>
                      Keep a wish in the jar
                      <input
                        value={wish}
                        disabled={book.wishes.length >= 20}
                        maxLength={150}
                        onChange={(e) => write(e.target.value)}
                      />
                    </label>
                    <button className="cg-btn" disabled={busy || !wish.trim() || book.wishes.length >= 20}>
                      Keep wish
                    </button>
                  </form>
                  {book.wishes.map((w, i) => (
                    <p key={i} className="cg-wish">
                      ✧ {w}{' '}
                      <button
                        disabled={busy}
                        onClick={() =>
                          update((b) => ({ ...b, wishes: b.wishes.filter((v, j) => i !== j || v !== w) }))
                        }
                      >
                        Release
                      </button>
                    </p>
                  ))}
                </>
              )}
              {door === 'Almanac' && (
                <>
                  <h3>
                    {phase.name} · {phase.percent}%
                  </h3>
                  <p className="cg-verse">{phase.lore}</p>
                  <p>
                    Tap the water to feed the koi. The little gold stars open the shelf, garden and bench. Touch
                    Pip at your own risk.
                  </p>
                  <p>
                    Watch for fireflies after dark. The clock button cycles through sunlight, night and local time.
                  </p>
                  <small>
                    {season.season} ·{' '}
                    {now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
                  </small>
                </>
              )}
            </div>
          </dialog>
        )}
      </div>
    </section>
  );
}
